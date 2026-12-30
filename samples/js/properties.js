'use strict';
include ('list_base');

class Properties extends ListBase {
	constructor (mode, x, y, w, h) {
		super(x, y, w, h);

		this.mode = mode;
		this.clickable_text_x = 0;
		this.filename = '';
		this.properties_value_x = 0;

		if (this.mode == 'properties') {
			this.properties = {
				meta : new Property('2K3.PROPERTIES.META', true),
				location : new Property('2K3.PROPERTIES.LOCATION', true),
				tech : new Property('2K3.PROPERTIES.TECH', true),
			}
		}
	}

	add_location () {
		const names = ['FILE NAME', 'FOLDER NAME', 'FILE PATH', 'SUBSONG INDEX', 'FILE SIZE', 'FILE CREATED', 'LAST MODIFIED'];
		const values = [panel.tf('%filename_ext%'), panel.tf('$directory_path(%path%)'), this.filename, panel.metadb.SubSong, panel.tf('[%filesize_natural%]'), panel.tf('[%file_created%]'), panel.tf('[%last_modified%]')];
		const urls = ['%filename_ext% IS ', '"$directory_path(%path%)" IS ', '%path% IS ', '%subsong% IS ', '%filesize_natural% IS ', '%file_created% IS ', '%last_modified% IS '];

		for (let i = 0; i < 7; i++) {
			this.data.push({
				Name : names[i],
				Value : values[i],
				Url : urls[i] + values[i]
			});
		}

		this.add_separator();
	}

	add_meta (f) {
		for (let i = 0; i < f.MetaCount; i++) {
			const name = f.MetaName(i).toUpperCase();
			const num = f.MetaValueCount(i);

			for (let j = 0; j < num; j++) {
				const value = f.MetaValue(i, j).replace(/[\n\r\t]/gm, ' ');
				let url = '';

				if (IsUUID(value)) {
					url = this.get_musicbrainz_url(name, value);
				}

				if (url.empty()) {
					url = name.toLowerCase() + (num == 1 ? ' IS ' : ' HAS ') + value;
				}

				this.data.push({
					Name : j == 0 ? name : '',
					Value : value,
					Url : url
				});
			}
		}

		if (this.data.length) {
			if (this.mode == 'properties_other_info') {
				this.data.unshift({
					Name : 'Metadata',
					Value : 'SECTION_HEADER',
				});
			}
			this.add_separator();
		}
	}

	add_other_info () {
		const first_section_names = ['Location', 'General'];
		const obj = fb.CreateHandleList(panel.metadb).GetOtherInfo();

		first_section_names.forEach(first_section_name => this.add_section(obj[first_section_name], first_section_name));

		_.forEach(obj, (section, name) => {
			if (!first_section_names.includes(name))
				this.add_section(section, name);
		});
	}

	add_section (obj, name) {
		this.data.push({
			Name : name,
			Value : 'SECTION_HEADER',
		});

		_(obj)
			.sortBy(['Priority', 'Name'])
			.forEach(item => {
				this.data.push({
					Name : item.Name,
					Value : item.Value,
				});
			});

		this.add_separator();
	}

	add_separator () {
		this.data.push({ Name : '', Value : '' });
	}

	add_tech (f) {
		const duration = utils.FormatDuration(Math.max(0, panel.metadb.Length));
		let tmp = [];

		this.data.push({
			Name : 'DURATION',
			Value : duration,
			Url : '%length% IS ' + duration,
		});

		for (let i = 0; i < f.InfoCount; i++) {
			const name = f.InfoName(i);
			const value = f.InfoValue(i).replace(/[\n\r\t]/gm, ' ');

			tmp.push({
				Name : name.toUpperCase(),
				Value : value,
				Url : '%__' + name.toLowerCase() + '% IS ' + value
			});
		}

		this.data.push(..._.orderBy(tmp, 'Name'));
		this.add_separator();
	}

	draw_row (gr, text, colour, x, y, w, h, text_alignment) {
		gr.WriteTextSimple(text, panel.fonts.normal, colour, x, y, w, h, text_alignment || DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_PARAGRAPH_ALIGNMENT_CENTER, DWRITE_WORD_WRAPPING_NO_WRAP, DWRITE_TRIMMING_GRANULARITY_CHARACTER);
	}

	get_musicbrainz_url (name, value) {
		switch (name) {
		case 'MUSICBRAINZ_ARTISTID':
		case 'MUSICBRAINZ ARTIST ID':
		case 'MUSICBRAINZ_ALBUMARTISTID':
		case 'MUSICBRAINZ ALBUM ARTIST ID':
			return 'https://musicbrainz.org/artist/' + value;
		case 'MUSICBRAINZ_ALBUMID':
		case 'MUSICBRAINZ ALBUM ID':
			return 'https://musicbrainz.org/release/' + value;
		case 'MUSICBRAINZ_RELEASEGROUPID':
		case 'MUSICBRAINZ RELEASE GROUP ID':
			return 'https://musicbrainz.org/release-group/' + value;
		case 'MUSICBRAINZ_RELEASETRACKID':
		case 'MUSICBRAINZ RELEASE TRACK ID':
			return 'https://musicbrainz.org/track/' + value;
		case 'MUSICBRAINZ_TRACKID':
		case 'MUSICBRAINZ TRACK ID':
			return 'https://musicbrainz.org/recording/' + value;
		case 'MUSICBRAINZ_WORKID':
		case 'MUSICBRAINZ WORK ID':
			return 'https://musicbrainz.org/work/' + value;
		default:
			return '';
		}
	}

	header_text () {
		return panel.tf('%artist% - %title%');
	}

	lbtn_up (x, y) {
		if (!this.containsXY(x, y))
			return false;

		switch (true) {
		case this.up_btn.lbtn_up(x, y):
		case this.down_btn.lbtn_up(x, y):
		case !this.in_range:
			break;
		default:
			let item = this.data[this.index];

			if (x > this.x + this.clickable_text_x && x < this.x + this.clickable_text_x + Math.min(item.Width, this.text_width) && typeof item.Url == 'string') {
				if (item.Url.startsWith('http')) {
					utils.Run(item.Url);
				} else {
					plman.ActivePlaylist = plman.CreateAutoPlaylist(plman.PlaylistCount, item.Value, item.Url);
				}
			}

			break;
		}

		return true;
	}

	move (x, y) {
		this.mx = x;
		this.my = y;
		window.SetCursor(IDC_ARROW);

		if (!this.containsXY(x, y))
			return false;

		this.index = Math.floor((y - this.y - Scale(12)) / panel.row_height) + this.offset;
		this.in_range = this.index >= this.offset && this.index < this.offset + Math.min(this.rows, this.count);

		switch (true) {
		case this.up_btn.move(x, y):
		case this.down_btn.move(x, y):
		case !this.in_range:
			break;
		default:
			let item = this.data[this.index];

			if (x > this.x + this.clickable_text_x && x < this.x + this.clickable_text_x + Math.min(item.Width, this.text_width) && typeof item.Url == 'string') {
				window.SetCursor(IDC_HAND);

				if (item.Url.startsWith('http')) {
					TT(item.Url);
				} else {
					TT('Autoplaylist: ' + item.Url);
				}
			} else {
				TT('');
			}
			break;
		}

		return true;
	}

	paint (gr) {
		if (this.count == 0)
			return;

		this.clickable_text_x = Math.min(this.w * 0.5, this.properties_value_x);
		this.text_width = this.w - this.clickable_text_x;

		for (let i = 0; i < Math.min(this.count, this.rows); i++) {
			let item = this.data[i + this.offset];

			if (item.Value == 'SECTION_HEADER') {
				this.draw_row(gr, item.Name, panel.colours.highlight, this.x, this.y + Scale(12) + (i * panel.row_height), this.w, panel.row_height);
			} else {
				this.draw_row(gr, item.Name, panel.colours.text, this.x, this.y + Scale(12) + (i * panel.row_height), this.clickable_text_x - 10, panel.row_height);
				this.draw_row(gr, item.Value, panel.colours.highlight, this.x + this.clickable_text_x, this.y + Scale(12) + (i * panel.row_height), this.text_width, panel.row_height);
			}
		}

		this.up_btn.paint(gr, panel.colours.text);
		this.down_btn.paint(gr, panel.colours.text);
	}

	rbtn_up (x, y) {
		if (this.mode == 'properties') {
			panel.m.AppendMenuItem(CheckMenuIf(this.properties.meta.enabled), 1300, 'Metadata');
			panel.m.AppendMenuItem(CheckMenuIf(this.properties.location.enabled), 1301, 'Location');
			panel.m.AppendMenuItem(CheckMenuIf(this.properties.tech.enabled), 1302, 'Tech Info');
			panel.m.AppendMenuSeparator();
		}

		panel.m.AppendMenuItem(EnableMenuIf(utils.IsFile(this.filename)), 1999, 'Open containing folder');
		panel.m.AppendMenuSeparator();
	}

	rbtn_up_done (idx) {
		switch (idx) {
		case 1300:
			this.properties.meta.toggle();
			this.refresh();
			break;
		case 1301:
			this.properties.location.toggle();
			this.refresh();
			break;
		case 1302:
			this.properties.tech.toggle();
			this.refresh();
			break;
		case 1999:
			Explorer(this.filename);
			break;
		}
	}

	refresh () {
		if (panel.metadb) {
			this.update();
		} else {
			this.filename = '';
			this.count = 0;
			this.data = [];
			window.Repaint();
		}
	}

	update () {
		this.data = [];
		this.properties_value_x = 0;
		this.filename = panel.metadb.Path;
		let fileinfo = panel.metadb.GetFileInfo();

		if (this.mode == 'properties') {
			if (this.properties.meta.enabled) {
				this.add_meta(fileinfo);
			}
			if (this.properties.location.enabled) {
				this.add_location();
			}
			if (this.properties.tech.enabled) {
				this.add_tech(fileinfo);
			}
		} else {
			this.add_meta(fileinfo);
			this.add_other_info();
		}

		this.data.pop();

		this.data.forEach(item => {
			item.Width = item.Value.calc_width(panel.fonts.normal);
			if (item.Value != 'SECTION_HEADER') {
				this.properties_value_x = Math.max(this.properties_value_x, item.Name.calc_width(panel.fonts.normal) + 20);
			}
		});

		this.count = this.data.length;
		this.offset = 0;
		this.index = 0;
		window.Repaint();
	}
}

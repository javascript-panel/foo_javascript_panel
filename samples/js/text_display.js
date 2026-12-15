'use strict';

class TextDisplay {
	static Mode = {
		TextOnly : 0,
		TextAlbumArt : 1,
		TextAlbumArtButtons : 2,
	};

	constructor (mode, x = 0, y = 0, w = 0, h = 0) {
		panel.display_objects.push(this);
		this.mode = mode;
		this.x = x;
		this.y = y;
		this.w = w;
		this.h = h;
		this.default_colour = 0;
		this.text_layout = null;
		this.text_height = 0;
		this.mx = 0;
		this.my = 0;
		this.offset = 0;
		this.text = '';
		this.text_display_default = utils.ReadUTF8(Paths.text + 'text_display_default')
		this.help_url = 'https://javascript-panel.github.io/guides/font-rgb/';

		this.properties = {
			text_tf : new Property('2K3.DISPLAY.TF', this.text_display_default),
			text_align : new Property('2K3.DISPLAY.TEXT_ALIGN', 2),
			paragraph_align : new Property('2K3.DISPLAY.PARAGRAPH_ALIGN', 2),
			per_second : new Property('2K3.DISPLAY.PER.SECOND', false),
			layout : new Property('2K3.DISPLAY.LAYOUT', 0), // 0 album art top text bottom 1 album art left text right
			margin : new Property('2K3.DISPLAY.MARGIN', 6),
		};

		if (this.mode == TextDisplay.Mode.TextAlbumArtButtons)
			this.properties.layout.value = 0;
	}

	clear_layout () {
		if (this.text_layout)
			this.text_layout = null;

		this.text = '';
	}

	containsXY (x, y) {
		return x > this.x && x < this.x + this.w && y > this.y && y < this.y + this.h;
	}

	refresh (force) {
		this.default_colour = this.mode == TextDisplay.Mode.TextOnly ? panel.colours.text : RGB(240, 240, 240);

		let tmp = '';
		let tfo = panel.get_tfo(this.properties.text_tf.value);

		if (panel.prefer_playing()) {
			let loc = plman.GetPlayingItemLocation();

			if (loc.IsValid)
				tmp = plman.FormatTitle(tfo, loc.PlaylistIndex, loc.PlaylistItemIndex);
			else
				tmp = playback.FormatTitle(tfo);
		} else {
			const PlaylistIndex = plman.ActivePlaylist;
			const PlaylistItemIndex = plman.GetPlaylistFocusItemIndex(PlaylistIndex);

			if (PlaylistItemIndex > -1)
				tmp = plman.FormatTitle(tfo, PlaylistIndex, PlaylistItemIndex);
		}

		if (force || tmp != this.text) {
			this.clear_layout()
			this.text = tmp;

			if (this.text.length) {
				if (this.mode == TextDisplay.Mode.TextOnly || this.properties.layout.value == 1)
					this.text_layout = utils.CreateTextLayout(this.text, panel.fonts.normal, this.properties.text_align.value, this.properties.paragraph_align.value);
				else
					this.text_layout = utils.CreateTextLayout(this.text, panel.fonts.normal, 2, 0);
			}
		}

		this.size();
		window.Repaint();
	}

// callbacks begin
	move (x, y) {
		this.mx = x;
		this.my = y;
	}

	playback_time () {
		if (this.properties.per_second.enabled)
			this.refresh();
	}

	paint (gr) {
		if (this.text_layout)
			gr.WriteTextLayout(this.text_layout, this.default_colour, this.x, this.y, this.w, this.h, this.offset);
	}

	rbtn_up (x, y) {
		if (this.properties.layout.value > 0)
			panel.m.AppendMenuItem(MF_GRAYED, 0, 'Text display options');

		panel.m.AppendMenuItem(MF_STRING, 1200, 'Custom text...');
		panel.m.AppendMenuItem(CheckMenuIf(this.properties.per_second.enabled), 1201, 'Per-second updates');
		panel.m.AppendMenuSeparator();

		if (this.mode == TextDisplay.Mode.TextAlbumArt) {
			panel.m.AppendMenuItem(MF_GRAYED, 1202, 'Layout');
			panel.m.AppendMenuItem(MF_STRING, 1203, 'Album Art top, Text bottom');
			panel.m.AppendMenuItem(MF_STRING, 1204, 'Album Art left, Text right');
			panel.m.CheckMenuRadioItem(1203, 1204, this.properties.layout.value + 1203);
			panel.m.AppendMenuSeparator();
		}

		if (this.mode == TextDisplay.Mode.TextOnly || this.properties.layout.value == 1) {
			// s10 used by album art
			panel.s11.AppendMenuItem(MF_STRING, 1210, 'Left');
			panel.s11.AppendMenuItem(MF_STRING, 1211, 'Right');
			panel.s11.AppendMenuItem(MF_STRING, 1212, 'Centre');
			panel.s11.CheckMenuRadioItem(1210, 1212, this.properties.text_align.value + 1210);
			panel.s11.AppendTo(panel.m, MF_STRING, 'Text alignment');
			panel.s12.AppendMenuItem(MF_STRING, 1220, 'Top');
			panel.s12.AppendMenuItem(MF_STRING, 1221, 'Bottom');
			panel.s12.AppendMenuItem(MF_STRING, 1222, 'Centre');
			panel.s12.CheckMenuRadioItem(1220, 1222, this.properties.paragraph_align.value + 1220);
			panel.s12.AppendTo(panel.m, MF_STRING, 'Paragraph alignment');
		}

		if (this.mode == TextDisplay.Mode.TextOnly) {
			panel.m.AppendMenuItem(MF_STRING, 1230, 'Margin...');
			panel.m.AppendMenuSeparator();
		} else {
			panel.m.AppendMenuItem(MF_GRAYED, 0, 'Album art options');
			albumart.rbtn_up(x, y);
		}
	}

	rbtn_up_done (idx) {
		switch (idx) {
		case 1200:
			try {
				const colour = utils.TextBox('You can use full title formatting here. Custom colours and fonts are supported. See Help.', window.Name, this.properties.text_tf.value, this.help_url);
				if (colour != this.properties.text_tf.value) {
					this.properties.text_tf.value = colour;
					this.refresh();
				}
			} catch (e) {}
			break;
		case 1201:
			this.properties.per_second.toggle();
			break;
		case 1203:
		case 1204:
			this.properties.layout.value = idx - 1203;
			this.refresh(true);
			TT('');
			break;
		case 1210:
		case 1211:
		case 1212:
			this.properties.text_align.value = idx - 1210;
			this.refresh(true);
			break;
		case 1220:
		case 1221:
		case 1222:
			this.properties.paragraph_align.value = idx - 1220;
			this.refresh(true);
			break;
		case 1230:
			const margin = parseInt(InputBox('Enter a margin here. It will be ignored if Album Art is enabled.', this.properties.margin.value));

			if (!isNaN(margin) && margin != this.properties.margin.value) {
				this.properties.margin.value = margin;
				this.size();
			}

			break;
		default:
			albumart.rbtn_up_done(idx);
			break;
		}

		window.Repaint();
	}

	size () {
		this.text_height = 0;

		if (this.mode == TextDisplay.Mode.TextOnly) {
			const margin_property = Scale(this.properties.margin.value);

			this.x = margin_property;
			this.y = margin_property;
			this.w = panel.w - (margin_property * 2);
			this.h = panel.h - (margin_property * 2);

			if (this.text_layout) {
				this.text_height = this.text_layout.CalcTextHeight(this.w);
			}
		} else {
			const margin = Scale(12);

			switch (this.properties.layout.value) {
			case 0: // album art top, text bottom
				const width = panel.w - (margin * 2);

				if (this.text_layout) {
					this.text_height = this.text_layout.CalcTextHeight(width);
				}

				const text_height = Math.min(this.text_height + margin, panel.h / 2);

				albumart.x = margin;
				albumart.y = margin;
				albumart.w = width;
				albumart.h = panel.h - text_height - (margin * 2);

				this.x = margin;
				this.y = panel.h - text_height;
				this.w = width;
				this.h = text_height - margin;

				if (this.mode == TextDisplay.Mode.TextAlbumArtButtons) {
					const offset = bs + Scale(16);

					albumart.h -= offset;
					this.y -= offset;
				}
				break;
			case 1: // album art left, text right
				albumart.x = margin;
				albumart.y = margin;
				albumart.w = (panel.w / 2) - margin;
				albumart.h = panel.h - (margin * 2);

				this.x = (margin * 2) + albumart.w;
				this.y = margin;
				this.w = albumart.w - margin;
				this.h = panel.h - (margin * 2);

				if (this.text_layout) {
					this.text_height = this.text_layout.CalcTextHeight(this.w);
				}
				break;
			}
		}

		if (this.text_height < this.h)
			this.offset = 0;
		else if (this.offset < this.h - this.text_height)
			this.offset = this.h - this.text_height;
	}

	wheel (s) {
		if (!this.containsXY(this.mx, this.my))
			return false;

		if (this.text_height > this.h) {
			this.offset += s * panel.scroll_step;

			if (this.offset > 0)
				this.offset = 0;
			else if (this.offset < this.h - this.text_height)
				this.offset = this.h - this.text_height;

			window.RepaintRect(this.x, this.y, this.w, this.h);
		}

		return true;
	}
// callbacks end
}

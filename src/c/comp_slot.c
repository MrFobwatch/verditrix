#include "comp_slot.h"
#include "config.h"

typedef struct {
    Complication super;
    /* Sizes match MAX_VALUE_BYTES / MAX_CAPTION_BYTES in src/pkjs/index.js */
    char value[48];
    char caption[32];
} SlotComplication;

static void s_init(Complication *base)   { (void)base; }
static void s_deinit(Complication *base) { (void)base; }
static void s_tick(Complication *base, struct tm *t) { (void)base; (void)t; }

/* The LECO number font only has digits and a few symbols */
static bool is_numeric(const char *s) {
    for (; *s; s++) {
        if (s[0] == '\xc2' && s[1] == '\xb0') { s++; continue; }  /* degree sign */
        if ((*s < '0' || *s > '9') && *s != '-' && *s != ':') return false;
    }
    return true;
}

static GSize text_size(const char *text, GFont font, int w, int h) {
    return graphics_text_layout_get_content_size(text, font, GRect(0, 0, w, h),
                                                 GTextOverflowModeTrailingEllipsis,
                                                 GTextAlignmentCenter);
}

/* First font in the list that fits text on one line of width w, else the last */
static GFont fit_font(const char *text, const char *const *keys, int n, int w) {
    GFont font = NULL;
    for (int i = 0; i < n; i++) {
        font = fonts_get_system_font(keys[i]);
        if (text_size(text, font, 1000, 60).w <= w) break;
    }
    return font;
}

static void s_draw(Complication *base, GContext *ctx, GRect bounds) {
    static const char *const NUMBER_FONTS[]  = { FONT_KEY_LECO_42_NUMBERS };
    static const char *const VALUE_FONTS[]   = { FONT_KEY_BITHAM_30_BLACK,
                                                 FONT_KEY_GOTHIC_28_BOLD,
                                                 FONT_KEY_GOTHIC_24_BOLD };
    static const char *const CAPTION_FONTS[] = { FONT_KEY_GOTHIC_28_BOLD,
                                                 FONT_KEY_GOTHIC_24_BOLD,
                                                 FONT_KEY_GOTHIC_18_BOLD };

    SlotComplication *self = (SlotComplication *)base;
    const char *value = self->value[0] ? self->value : "--";

    int cx = bounds.origin.x + bounds.size.w / 2;
    int cy = bounds.origin.y + bounds.size.h / 2;
    int u  = (bounds.size.w < bounds.size.h ? bounds.size.w : bounds.size.h) / 10;
    int w  = u * 6;
    if (w <= 0) return;  /* the closing door squeezes the bounds to nothing */

    graphics_context_set_text_color(ctx, OMNI_COMP_TEXT);

    /* Value sits on the centre line; long text wraps to a second line above it */
    GFont font = is_numeric(value)
        ? fit_font(value, NUMBER_FONTS, ARRAY_LENGTH(NUMBER_FONTS), w)
        : fit_font(value, VALUE_FONTS,  ARRAY_LENGTH(VALUE_FONTS),  w);
    if (text_size(value, font, 1000, 60).w > w) w = u * 5;  /* two lines reach higher, where it narrows */
    int h = text_size(value, font, w, 56).h;
    graphics_draw_text(ctx, value, font, GRect(cx - w / 2, cy - h, w, h + 6),
                       GTextOverflowModeTrailingEllipsis, GTextAlignmentCenter, NULL);

    if (self->caption[0]) {
        int cw = u * 5;  /* the diamond is narrower down here */
        font = fit_font(self->caption, CAPTION_FONTS, ARRAY_LENGTH(CAPTION_FONTS), cw);
        graphics_draw_text(ctx, self->caption, font,
                           GRect(cx - cw / 2, cy + u / 2, cw, 32),
                           GTextOverflowModeTrailingEllipsis, GTextAlignmentCenter, NULL);
    }
}

static const ComplicationVTable s_vtable = {
    .init   = s_init,
    .deinit = s_deinit,
    .tick   = s_tick,
    .draw   = s_draw,
};

static SlotComplication s_slots[MAX_SLOTS] = {
    [0 ... MAX_SLOTS - 1] = { .super = { .vtable = &s_vtable, .name = "Slot" } }
};

Complication *comp_slot_get(int slot) {
    return &s_slots[slot].super;
}

void comp_slot_set(int slot, const char *value, const char *caption) {
    SlotComplication *self = &s_slots[slot];
    snprintf(self->value,   sizeof(self->value),   "%s", value   ? value   : "");
    snprintf(self->caption, sizeof(self->caption), "%s", caption ? caption : "");
}

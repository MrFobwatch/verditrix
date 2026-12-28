#include "registry.h"
#include "comp_slot.h"

/* Forward declarations from each complication module */
extern Complication *comp_date;
extern Complication *comp_battery;

/* Everything that exists; s_active holds the ones being shown, in order */
#define N_ALL (MAX_SLOTS + 2)
static Complication *s_active[N_ALL];
static int s_count   = 0;
static int s_current = 0;

static Complication *any_complication(int i) {
    if (i < MAX_SLOTS)  return comp_slot_get(i);
    if (i == MAX_SLOTS) return comp_date;
    return comp_battery;
}

void registry_init(void) {
    for (int i = 0; i < N_ALL; i++) complication_init(any_complication(i));
}

void registry_deinit(void) {
    for (int i = 0; i < N_ALL; i++) complication_deinit(any_complication(i));
}

bool registry_configure(int slot_count, bool show_date, bool show_battery) {
    Complication *next[N_ALL];
    int count = 0;
    for (int i = 0; i < slot_count && i < MAX_SLOTS; i++) next[count++] = comp_slot_get(i);
    if (show_date)    next[count++] = comp_date;
    if (show_battery) next[count++] = comp_battery;

    if (count == s_count && memcmp(next, s_active, count * sizeof(next[0])) == 0) return false;

    memcpy(s_active, next, count * sizeof(next[0]));
    s_count   = count;
    s_current = 0;
    return true;
}

int registry_count(void) {
    return s_count;
}

void registry_next(void) {
    registry_set_current(s_current + 1);
}

void registry_tick(struct tm *t) {
    /* Tick all complications, not just active — keeps their cached state
     * fresh so no flicker when cycling to a stale one. */
    for (int i = 0; i < N_ALL; i++) complication_tick(any_complication(i), t);
}

void registry_draw(GContext *ctx, GRect bounds) {
    registry_draw_index(s_current, ctx, bounds);
}

void registry_draw_index(int idx, GContext *ctx, GRect bounds) {
    if (idx < 0 || idx >= s_count) idx = 0;
    /* With nothing to show, an empty slot draws the placeholder */
    complication_draw(s_count ? s_active[idx] : comp_slot_get(0), ctx, bounds);
}

void registry_set_current(int idx) {
    s_current = s_count ? ((idx % s_count) + s_count) % s_count : 0;
}

int registry_current_idx(void) {
    return s_current;
}

int registry_peek_next(void) {
    return s_count ? (s_current + 1) % s_count : 0;
}

const char* registry_current_name(void) {
    return s_count ? s_active[s_current]->name : "None";
}

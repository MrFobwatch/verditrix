#pragma once
#include "complication.h"

/*
 * registry.h — owns the list of complications being shown.
 *
 * The list is the phone's slots, then the date, then the watch battery, each
 * only when enabled. Readings from the phone need no new code here. To add a
 * complication the watch supplies itself:
 *   1. Create src/c/comp_yourname.c with a Complication* global pointing to
 *      your concrete instance's super field, and extern-declare it in registry.c.
 *   2. Add it to any_complication() and registry_configure() in registry.c.
 */

void registry_init(void);
void registry_deinit(void);

/* Choose what is shown. Returns true, and goes back to the first complication,
 * if that changed the list. */
bool registry_configure(int slot_count, bool show_date, bool show_battery);

/* How many complications are shown; can be 0. */
int registry_count(void);

/* Cycle to next complication. Caller is responsible for triggering redraw. */
void registry_next(void);

/* Forward tick events to all complications. */
void registry_tick(struct tm *t);

/* Render active complication into the given bounds. */
void registry_draw(GContext *ctx, GRect bounds);

/* Render a specific complication by index. idx is clamped to [0, N-1]. */
void registry_draw_index(int idx, GContext *ctx, GRect bounds);

/* Set the active complication index directly (called by scroll done cb). */
void registry_set_current(int idx);

/* Return the current active index. */
int registry_current_idx(void);

/* Return what the next index would be after cycling (does not change state). */
int registry_peek_next(void);

/* For diagnostics */
const char *registry_current_name(void);

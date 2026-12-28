#pragma once
#include "complication.h"

/*
 * comp_slot — complications whose content comes from the phone.
 *
 * The user picks up to MAX_SLOTS readings in the Pebble app. The phone script
 * (src/pkjs/index.js) turns each one into two strings, a value and a caption;
 * a slot only lays them out, so it needs no knowledge of what they mean.
 */
#define MAX_SLOTS 5

Complication *comp_slot_get(int slot);

/* NULL leaves a string empty. An empty value is drawn as "--". */
void comp_slot_set(int slot, const char *value, const char *caption);

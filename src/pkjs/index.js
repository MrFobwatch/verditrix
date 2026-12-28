/*
 * Fills the watch's complication slots with the readings the user picked in the
 * Pebble app (Settings > Plugins > Complications), read through its plugins.
 *
 * The Pebble app decides which readings and in what order. This face decides how
 * many of them to show (its settings page) and how to turn each into text.
 */

var keys = require('message_keys');

var MAX_SLOTS         = 5;
var MAX_VALUE_BYTES   = 47;  /* buffers in comp_slot.c, less the terminator */
var MAX_CAPTION_BYTES = 31;
var RETRY_MS          = 5000;
var ANSWER_MS         = 10000;  /* how long a reading may hold up the others */

/* === Settings === */

var settings = { count: MAX_SLOTS, date: true, battery: true };

function loadSettings() {
  try {
    var saved = JSON.parse(localStorage.getItem('settings')) || {};
    Object.keys(settings).forEach(function(k) {
      if (typeof saved[k] === typeof settings[k]) settings[k] = saved[k];
    });
  } catch (e) {
    console.log('Settings unreadable, using defaults');
  }
}

/* === Turning a reading into text === */

/* Readings that say more with another property of the same instance under them.
 * The rest are captioned with their own name. */
var CAPTION_FROM = {
  'weather/location/temperature':    'condition',
  'weather/location/condition':      'name',
  'weather/hour/temperature':        'condition',
  'calendar/event/starts_at':        'name',
  'calendar/event/ends_at':          'name',
  'calendar/event/name':             'starts_at',
  'music/track/title':               'artist',
  'music/track/artist':              'title',
  'notifications/notification/name': 'app',
  'notifications/notification/body': 'name'
};
var CAPTION_TEXT = {
  'phone/phone_state/battery_level': 'Phone'  /* not the watch's battery */
};

var clock12h = false;

function timeText(seconds) {
  var d = new Date(seconds * 1000);
  var h = d.getHours();
  if (clock12h) h = h % 12 || 12;
  return h + ':' + ('0' + d.getMinutes()).slice(-2);
}

/* A property holds the same reading in one or more shapes; '' if none is text */
function textOf(property) {
  if (!property) return '';
  var n = property.numericValue;
  if (n && /^°/.test(n.unit || '')) return Math.round(n.value) + '°';
  if (property.shortText) return property.shortText.text;
  if (n) return Math.round(n.value * 10) / 10 + (n.unit || '');
  if (property.timestamp) return timeText(property.timestamp.value);
  if (property.boolean) return property.boolean.value ? 'On' : 'Off';
  if (property.longText) return property.longText.text;
  return '';
}

/* Cut to a number of UTF-8 bytes without splitting a character */
function clip(text, maxBytes) {
  var out = '', bytes = 0;
  for (var i = 0; i < text.length; i++) {
    var c = text.charCodeAt(i), ch = text[i], size = c < 0x80 ? 1 : c < 0x800 ? 2 : 3;
    if (c >= 0xD800 && c < 0xDC00 && i + 1 < text.length) { ch += text[++i]; size = 4; }
    if (bytes + size > maxBytes) break;
    out += ch;
    bytes += size;
  }
  return out;
}

/* === The user's picks === */

var picks = [];  /* in order: { source, category, item, property, index, sub, state, value, caption } */

function readPick(pick, envelope) {
  var instance = (envelope.instances || [])[pick.index];
  var props = instance ? instance.properties : {};
  var path = pick.source + '/' + pick.property;
  var label = pick.property.replace(/_/g, ' ');

  pick.value = textOf(props[pick.property]);
  pick.caption = CAPTION_TEXT[path] || textOf(props[CAPTION_FROM[path]]) ||
                 label.charAt(0).toUpperCase() + label.slice(1);
  pick.state = pick.value ? 'ready' : 'unusable';
}

function subscribePick(pick) {
  var properties = [pick.property];
  var extra = CAPTION_FROM[pick.source + '/' + pick.property];
  if (extra) properties.push(extra);

  pick.state = 'waiting';
  pick.sub = Pebble.subscribeToSource({
    category:   pick.category,
    item:       pick.item,
    properties: properties,
    onData: function(envelope) {
      readPick(pick, envelope);
      refresh();
    },
    /* The subscription stays open, so a later update may still succeed */
    onError: function(err) {
      console.log(pick.source + ': ' + err.code + ' ' + err.message);
      if (pick.state === 'waiting') pick.state = 'unusable';
      refresh();
    }
  });

  var sub = pick.sub;
  setTimeout(function() {
    if (pick.sub !== sub || pick.state !== 'waiting') return;
    pick.state = 'unusable';
    refresh();
  }, ANSWER_MS);
}

function unsubscribePick(pick) {
  if (pick.sub) pick.sub.unsubscribe();
  pick.sub = null;
}

/* Use the first settings.count picks, passing over any that can't be read or
 * have nothing to show. Picks past those are not subscribed to, so the user is
 * never asked for a permission that nothing on the face needs. */
function refresh() {
  var wanted = settings.count;
  picks.forEach(function(pick) {
    if (wanted <= 0) { unsubscribePick(pick); return; }
    if (!pick.sub) subscribePick(pick);
    if (pick.state !== 'unusable') wanted--;
  });

  /* Send complete sets only, so the watch's list doesn't change once per answer */
  var waiting = picks.some(function(p) { return p.sub && p.state === 'waiting'; });
  if (!waiting) sendToWatch();
}

function onPicks(envelope) {
  picks.forEach(unsubscribePick);
  picks = [];
  (envelope.instances || []).slice(0, MAX_SLOTS).forEach(function(slot) {
    var p = slot.properties;
    var category = textOf(p.category), item = textOf(p.item), property = textOf(p.property);
    if (!category || !item || !property) return;
    picks.push({
      source: category + '/' + item, category: category, item: item, property: property,
      index: p.index && p.index.numericValue ? p.index.numericValue.value : 0,
      sub: null, state: 'waiting', value: '', caption: ''
    });
  });
  refresh();
}

/* === Sending === */

var sending = false, sendAgain = false, lastSent = '';

function sendToWatch(force) {
  if (sending) { sendAgain = true; return; }

  var ready = picks.filter(function(p) { return p.sub && p.state === 'ready'; });
  var message = {};
  message[keys.SLOT_COUNT]   = ready.length;
  message[keys.SHOW_DATE]    = settings.date ? 1 : 0;
  message[keys.SHOW_BATTERY] = settings.battery ? 1 : 0;
  ready.forEach(function(pick, i) {
    message[keys.SLOT_VALUE + i]   = clip(pick.value, MAX_VALUE_BYTES);
    message[keys.SLOT_CAPTION + i] = clip(pick.caption, MAX_CAPTION_BYTES);
  });

  var encoded = JSON.stringify(message);
  if (encoded === lastSent && !force) return;

  sending = true;
  Pebble.sendAppMessage(message, function() {
    sending = false;
    lastSent = encoded;
    if (sendAgain) { sendAgain = false; sendToWatch(); }
  }, function() {
    console.log('Watch did not accept the update, trying again');
    setTimeout(function() {
      sending = false;
      sendAgain = false;
      sendToWatch(true);
    }, RETRY_MS);
  });
}

/* === Events === */

Pebble.addEventListener('ready', function() {
  loadSettings();
  if (!Pebble.subscribeToSource) {
    console.log('This version of the Pebble app has no plugins');
    sendToWatch();
    return;
  }
  Pebble.subscribeToSource({
    category: 'preferences', item: 'units', properties: ['clock'],
    onData: function(envelope) {
      var units = (envelope.instances || [])[0];
      clock12h = !!units && textOf(units.properties.clock) === '12h';
    },
    onError: function(err) { console.log('Units: ' + err.code); }
  });
  Pebble.subscribeToSource({
    category: 'preferences', item: 'complications',
    onData: onPicks,
    onError: function(err) { 
      console.log('Complications: ' + err.code + ' ' + err.message);
      sendToWatch();
    }
  });
});

Pebble.addEventListener('appmessage', function(e) {
  if (e.payload.REQUEST_UPDATE) sendToWatch(true);
});

/* From src/config/index.html: {} reads the settings, { settings } changes them */
Pebble.addEventListener('configmessage', function(e) {
  if (e.data && e.data.settings) {
    var s = e.data.settings;
    settings = {
      count:   Math.max(0, Math.min(MAX_SLOTS, Number(s.count) || 0)),
      date:    !!s.date,
      battery: !!s.battery
    };
    localStorage.setItem('settings', JSON.stringify(settings));
    refresh();
  }
  e.respond({ settings: settings });
});

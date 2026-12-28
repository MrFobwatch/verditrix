/*
 * Weather comes from the Pebble app's weather plugin (weather/location), which
 * handles location, fetching and refreshing. The watch only shows the result.
 */

/* Plugin condition codes, as labels short enough for the diamond */
var CONDITION_LABELS = {
  sun:           'Clear',
  partly_cloudy: 'Cloudy',
  cloudy:        'Cloudy',
  light_rain:    'Rain',
  heavy_rain:    'Rain',
  light_snow:    'Snow',
  heavy_snow:    'Snow',
  rain_and_snow: 'Sleet'
};

var latest = null;  /* last reading, re-sent whenever the watch asks */

function textOf(property) {
  if (!property) return '';
  var shape = property.shortText || property.longText;
  return shape ? shape.text : '';
}

function sendWeather() {
  if (!latest) return;
  Pebble.sendAppMessage(latest, null, function() {
    console.log('Weather: watch did not accept the reading');
  });
}

function onWeather(envelope) {
  var place = envelope.instances && envelope.instances[0];
  if (!place) { console.log('Weather: no locations'); return; }

  var props = place.properties;
  var message = {};

  /* Any property or shape can be missing; the watch keeps its old value then */
  if (props.temperature && props.temperature.numericValue) {
    message.TEMPERATURE = Math.round(props.temperature.numericValue.value);
  }
  var condition = CONDITION_LABELS[textOf(props.condition_code)] || textOf(props.condition);
  if (condition) message.CONDITIONS = condition;

  if (!Object.keys(message).length) return;
  latest = message;
  sendWeather();
}

function subscribeToWeather() {
  if (!Pebble.subscribeToSource) {
    console.log('Weather: this version of the Pebble app has no plugins');
    return;
  }
  Pebble.subscribeToSource({
    category:   'weather',
    item:       'location',
    properties: ['temperature', 'condition', 'condition_code'],
    onData:     onWeather,
    /* The subscription stays open after an error, so the next update may succeed */
    onError:    function(err) {
      console.log('Weather plugin error: ' + err.code + ' ' + err.message);
    }
  });
}

Pebble.addEventListener('ready', subscribeToWeather);
Pebble.addEventListener('appmessage', function(e) {
  if (e.payload.REQUEST_WEATHER) sendWeather();
});

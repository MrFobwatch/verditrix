# Verditrix

A Pebble watchface with an animated X-shaped door that opens to reveal a complication, then closes after a hold period. Inspired by the Omnitrix aesthetic.

## Features

- Animated X-half door that opens and closes with eased timing
- Time displayed on the door faces while closed
- Complications: up to five from the Pebble app, plus date and watch battery — tap to scroll between them
- Iris-close exit animation when the door closes
- Sequence state machine: blink-in → hold → warning blink → close
- Tap to open; subsequent taps scroll to the next complication and reset the hold timer
- Rotating bezel nodes that advance with each complication scroll
- Shows the readings you pick in the Pebble app (weather, calendar, phone battery, music and more) through its [plugins](https://developer.repebble.com/guides/plugins/); needs Pebble app 2.0.0 or later

## Choosing complications

- **Which readings, and their order:** in the Pebble app, under Settings → Plugins → Complications. Every watchface that supports complications shares this list.
- **How many of them this face shows:** in this face's settings, which also turn the date and watch battery on or off.

A reading that can't be read or has nothing to show is skipped, and the next one takes its place.

## Platform Support

| Platform | Model | Display |
|----------|-------|---------|
| **emery** | Pebble Time 2 | 200×228 rectangular — rect border + L-brackets |
| **gabbro** | Pebble Round 2 | 260×260 round — circle border + arc decorations |

## Building

Requires the [Pebble SDK](https://developer.repebble.com/sdk/) 4.44 or later.

```bash
pebble build
```

### Run in emulator

```bash
# Rectangular (Pebble Time 2)
pebble install --emulator emery

# Round (Pebble Round 2)
pebble install --emulator gabbro
```

### Install on device

```bash
pebble install --cloudpebble
```

## License

MIT © 2026 MrFobwatch

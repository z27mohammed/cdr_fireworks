# cdr_fireworks: free FiveM firework show designer with New Year countdown
> **v1.1.0, free.** Made by Cedar Scripts. Support, feedback and bug reports: https://discord.gg/N7MJxzhPAS

**[▶ Watch a show and build your own in the browser](https://z27mohammed.github.io/cedar-demos/fireworks/)**, nothing to install.

![A show in the designer, then the New Year countdown](.github/media/demo.gif)

A firework show designer for FiveM. Build a show on a timeline, watch the preview while you work, then start it for the whole server: at once, with a countdown, at a set time, or at midnight on New Year's Eve.

Works on Qbox, QBCore, ESX and without a framework. No dependencies, no database. English, Italian, Arabic (right to left), German, French, Spanish, Brazilian Portuguese, Turkish, Polish and Dutch.

German, French, Spanish, Brazilian Portuguese, Turkish, Polish and Dutch are new. Better wording? Tell us on [Discord](https://discord.gg/N7MJxzhPAS).

<p><img src=".github/media/designer.png" width="49%" alt="The designer: timeline, effects and live preview"> <img src=".github/media/arabic.png" width="49%" alt="The designer in Arabic, right to left"></p>

*UI renders: English and Arabic.*

**Something for the other 364 days?** Cedar Arcade is our paid arcade: 8 original games on cabinets you place, with tickets and tournaments. [Play 2 of them in your browser](https://z27mohammed.github.io/cedar-demos/arcade/).

## Install
**[Download cdr_fireworks.zip](https://github.com/z27mohammed/cdr_fireworks/releases/latest/download/cdr_fireworks.zip)** and unpack it.

1. Put the folder into your resources. It has to be called `cdr_fireworks`: a ZIP from GitHub unpacks as `cdr_fireworks-main`, so rename it.
2. Add `ensure cdr_fireworks` to `server.cfg`, **below** your framework and your inventory. Started above them, it does not find groups, jobs and items.
3. Decide who may use the designer. One of these is enough:
   - `add_ace group.admin cdr_fireworks.admin allow` in `server.cfg`. Without a framework you also need one line per admin that puts him into the group: `add_principal identifier.fivem:1234567 group.admin`
   - a framework group listed in `Config.Groups` (default: `admin`, `superadmin`, `god`)
   - a job listed in `Config.Jobs`
4. Set `Config.TimeZone` in `config.lua` to the zone of your players, for example `'Europe/Rome'`. Many rented servers run on UTC, and the New Year show is on by default. When the resource starts, the console prints the time of the next show.
5. For another language: `setr ox:locale "it"` in `server.cfg`, or set `Config.Locale`. Included: `en`, `it`, `ar`, `de`, `fr`, `es`, `pt-br`, `tr`, `pl`, `nl`. For your own, copy `locales/en.json`, for example to `locales/sv.json`, and translate the texts.

Type `/fireworks` in the game.

## New Year

The New Year show is **on by default**. It plays at the place `pier`, on the water off Del Perro Pier, and the countdown appears on every screen ten minutes before midnight. To switch it off: `Config.NewYear.enabled = false`, or the switch under "Schedule" in the designer.

Before the day:

- **Check the time.** Type `fireworks` in the server console. It lists the planned shows with date and time in your `Config.TimeZone`.
- **Move your automatic restart.** Many servers restart at 00:00. After a restart in the middle of the show it goes on at the right position, but nobody is there to see it.
- **Make it night in the game**, see below. At midnight of the real clock it may be noon in the game.
- **Rehearse.** Start the show "New Year" by hand with a countdown of 10 seconds. In December its message already speaks of the coming year.

Show, place and countdown can be changed under "Schedule". A change made there wins over `config.lua`. If you change the show or the launch points while the countdown is already running, the new version plays.

`/fireworks stop` during the countdown does not cancel New Year: a planned show that has not begun can only be cancelled by its number, or in the designer after a question. To get a cancelled show back, switch it off and on again under "Schedule".

## Make it night

Fireworks need a dark sky, and most weather scripts do not follow the real clock. Put these lines into a server file of any resource of yours. They work with `qb-weathersync` and with `Renewed-Weathersync`, which answers to the same calls:

```lua
local function night()
    exports['qb-weathersync']:setTime(23, 0)
    exports['qb-weathersync']:setWeather('EXTRASUNNY')   -- a sky without clouds
    exports['qb-weathersync']:setTimeFreeze(true)
end
AddEventHandler('cdr_fireworks:onStart', night)          -- when the countdown begins, or the show if there is no countdown
AddEventHandler('cdr_fireworks:onZero', night)           -- once more at the big moment, in case the weather has changed since
AddEventHandler('cdr_fireworks:onEnd', function()
    exports['qb-weathersync']:setTimeFreeze(false)       -- the time goes on from there
end)
```

With another weather script use its own exports in the same three places, or type its command for night before the show.

## The designer

| | |
|---|---|
| Add an effect | drag it from the row of shells onto a track, or double-click the timeline |
| Insert as | one, a salvo on all tracks, a wave, a fan, a volley |
| Select | click, Shift-click, or draw a box |
| Move | drag, or the arrow keys (Shift = four steps). Alt while dragging switches the snap off |
| Choose without a mouse | `,` and `.` go to the previous and next effect, Enter adds one at the playhead |
| Edit | Ctrl+C, X, V, D (duplicate), A, Z, Y, S (save), M (mirror), Delete |
| View | Space plays, Home and End jump, mouse wheel scrolls, Ctrl+wheel or + and - zoom |

The gold flag is the "big moment": the countdown ends there, and the message appears on every screen. `{year}` in the message becomes the year.

The bar above the tracks shows how many effects are alive at the same time. Where it turns red there are more than `Config.MaxEffects`, and the game leaves the rest out. The sparks of launches and trails do not count here: they come on top, at most half as many.

**Shows and places are separate.** A show has up to 8 tracks, a place has 1 to 8 launch points. Track 1 fires from point 1, and so on. When a place has fewer points than the show has tracks, the tracks begin again at point 1. So every show can be used anywhere, and an exported show never contains coordinates.

"Try it here, only for you" plays the show about 100 m in front of you, wherever you stand, and nobody else sees it. Opening the designer again stops it.

Launch points can be set on land, on roofs and on water. Between 100 and 150 m from the audience is a good distance: the shells burst 70 to 140 m high.

Included shows: New Year, Ivory wedding, Festa in piazza, Opening night, Summer on the river, And the winner is. You can change them; "Restore original" brings them back.

## Commands

| Command | Who | |
|---|---|---|
| `/fireworks` | admins | opens the designer |
| `/fireworks start <show> <place> [seconds]` | admins, console | starts a show, with a countdown if you give one, for example `/fireworks start winner legion 10` |
| `/fireworks stop` | admins, console | stops everything that is playing or was started by hand. Planned shows that have not begun stay |
| `/fireworks stop <number>` | admins, console | stops or cancels this one. The numbers are in the list of the console and in the answer to `stop` |
| `fireworks` | console | lists shows, places, running and planned shows |
| `/fireworksettings` | everybody | detail, flashes, sound, countdown |

## For players

`/fireworksettings` is saved for each player: less detail (fewer effects at once), soft or no light flashes, volume, and a large, small or no countdown.

## Performance

- The server sends a show once, with its start time. Every client plays it from the shared clock. There is no network event per rocket.
- Someone who joins later enters at the right position.
- Nothing runs while no show is active. Light is only drawn in the moment of a burst.
- `Config.ViewDistance`, `Config.MaxEffects` and `Config.MaxEffectsLow` limit what a client creates.

## A rocket as an item (off by default)

Set `Config.Rocket.enabled = true` and add the item `firework_rocket`. The server takes one item per rocket and checks cooldown and distance.

The picture is in this folder: copy `install/firework_rocket.png` to `ox_inventory/web/images` or `qb-inventory/html/images`.

ox_inventory, `data/items.lua` (the script removes the item itself, so do not add `consume`):
```lua
['firework_rocket'] = { label = 'Firework rocket', weight = 200, stack = true, close = true },
```
QBCore, `qb-core/shared/items.lua`:
```lua
firework_rocket = { name = 'firework_rocket', label = 'Firework rocket', weight = 200, type = 'item', image = 'firework_rocket.png', unique = false, useable = true, shouldClose = true, description = 'Stand back' },
```
ESX without ox_inventory:
```sql
INSERT INTO `items` (`name`, `label`, `weight`) VALUES ('firework_rocket', 'Firework rocket', 1);
```
Without a framework set `Config.Rocket.command = 'rocket'`: a command with the same cooldown and no item.

## For developers

Server exports. Each returns a value, or `false` and an error key:

```lua
-- place: id of a place, or a list of 1 to 8 points (vector3 or { x=, y=, z= })
local id, err = exports.cdr_fireworks:StartShow('wedding', 'legion', { countdown = 10, near = true })
exports.cdr_fireworks:StartShow('winner', { vector3(195.2, -933.8, 30.7) })
exports.cdr_fireworks:StopShow(id)      -- returns how many were stopped, and how many planned shows are still waiting.
                                        -- Without an id: all shows, except planned ones that have not begun
exports.cdr_fireworks:GetRunning()      -- { { id, name, show, place, start, zero, length }, ... }
exports.cdr_fireworks:GetShows()        -- { { id, name, count, length, tracks, zero }, ... }
exports.cdr_fireworks:GetPlaces()       -- { { id, name, points }, ... }
exports.cdr_fireworks:SaveShow(show, id)
```

Server events, for `AddEventHandler`:

```lua
AddEventHandler('cdr_fireworks:onStart', function(run) end)          -- the countdown begins, or the show if there is no countdown
AddEventHandler('cdr_fireworks:onZero', function(run) end)           -- the big moment
AddEventHandler('cdr_fireworks:onEnd', function(run, stopped) end)   -- stopped = true when somebody stopped it
```

`run` is one entry of `GetRunning`. `run.start` (the first cue) and `run.zero` (the big moment) are ms on the timer of the server, so `run.zero - GetGameTimer()` is the time that is left. `run.entry` is set when the schedule started it. You may start and stop shows inside these events. `run.name` is text that somebody typed: escape it before you put it into HTML.

Clients have `cdr_fireworks:onZero` and `cdr_fireworks:onEnd` too, and `exports.cdr_fireworks:GetRunning()` with the position in ms.

A show:

```lua
{
    name = 'My show', message = 'Welcome', zero = 0,      -- zero: the big moment in ms
    cues = {
        -- ms, track, effect, colour, height in m, size, lean in degrees
        { 0,    1, 'fountain', 'ffc94d', 0,  1.2, 0 },
        { 3000, 2, 'peony',    'ffc94d', 95, 1.5, 0 },
    },
}
```

Effects: `rocket mortar candle fountain` start at the ground and take a colour. `peony salute fizzle burst_rwb ring_rwb spiral_rwb repeat_rwb burst_rgw ring_rgw spiral_rgw repeat_rgw` burst at a height and have their own colours. For these the time is the moment of the burst; the launch comes before it.

All particle names are in `client/world.lua`, everything that depends on a framework is in `bridge/server.lua`, and the look of the interface is a list of colours at the top of `web/css/app.css`.

## Troubleshooting

- **"You are not allowed to do this."** The ace, group or job is missing, see Install. If you use a group or a job, `ensure cdr_fireworks` has to stand below the framework. An `add_ace` line works at once when you type it into the server console, and after a restart when it is in `server.cfg`.
- **The New Year countdown comes at the wrong hour.** Set `Config.TimeZone`. When the resource starts, the console prints the time it uses and when the next show is. A city that is not in the list works as a distance to UTC, for example `'+02:00'`.
- **A place has no effects.** Players further away than `Config.ViewDistance` do not see it.
- **"particle dictionary ... did not load"** in the F8 console: this game build does not have it. The rest of the show plays.
- **Where are my shows?** In the key-value store of the server. They survive an update of this folder. To move them to another server, use Export and Import.

Support: https://discord.gg/N7MJxzhPAS

## More from Cedar Scripts
- **Free:** [cdr_chess](https://github.com/z27mohammed/cdr_chess), chess at a table, others can watch live. **[Play it in your browser](https://z27mohammed.github.io/cedar-demos/chess/)**
- **Free:** [cdr_boombox](https://github.com/z27mohammed/cdr_boombox), a boombox everybody nearby hears, with its own music. **[Hear it in your browser](https://z27mohammed.github.io/cedar-demos/boombox/)**
- **Free:** [cdr_chat](https://github.com/z27mohammed/cdr_chat), a chat theme with three looks and /me /do /ooc. **[Try it in your browser](https://z27mohammed.github.io/cedar-demos/chat/)**
- **Free:** [cdr_pocket](https://github.com/z27mohammed/cdr_pocket), a phone game for LB Phone and sd-phone. **[Play it in your browser](https://z27mohammed.github.io/cedar-demos/pocket/)**
- **Free:** [cdr_skyline](https://github.com/z27mohammed/cdr_skyline), an arcade cabinet game with leaderboards. **[Play it in your browser](https://z27mohammed.github.io/cedar-demos/skyline/)**
- **Free:** [cdr_loading](https://github.com/z27mohammed/cdr_loading), a loading screen you can play. **[Play it in your browser](https://z27mohammed.github.io/cedar-demos/loading/)**
- **Free:** [cdr_hud](https://github.com/z27mohammed/cdr_hud), [cdr_deathscreen](https://github.com/z27mohammed/cdr_deathscreen), [cdr_busking](https://github.com/z27mohammed/cdr_busking)
- [Cedar Arcade](https://cedar-scripts.tebex.store/package/7930388), €24.99 plus VAT: 8 original arcade games on cabinets you place, with tickets and tournaments. **[Play 2 of the games in your browser](https://z27mohammed.github.io/cedar-demos/arcade/)** · [Docs](https://github.com/z27mohammed/cdr_arcade-docs) · [Film](https://youtu.be/5OnKwcf_hT8)
- [HUD Pro](https://cedarscripts.gumroad.com/l/cdr-hud-pro), €19.99: HUD that players rearrange by dragging, with a server default and locks. **[Try it in your browser](https://z27mohammed.github.io/cedar-demos/hud-pro/)** · [Docs](https://github.com/z27mohammed/cdr_hud_pro-docs) · [Film](https://youtu.be/Qk31o7mzP0w)
- [Cedar UI](https://cedarscripts.gumroad.com/l/cdr-ui), €19.99: notifications, menus, dialogs, progress and 8 skill checks in 6 themes. **[Try it in your browser](https://z27mohammed.github.io/cedar-demos/ui/)** · [Docs](https://github.com/z27mohammed/cdr_ui-docs) · [Film](https://youtu.be/0Fn4ptUWkQo)

**All demos on one road:** [scroll to drive past every script](https://z27mohammed.github.io/cedar-demos/) and try it in your browser.

Cheaper together: [Interface Pack](https://cedarscripts.gumroad.com/l/cdr-interface-pack) (HUD Pro, Cedar UI) €29.99 · [Activity Pack](https://cedarscripts.gumroad.com/l/cdr-activity-pack) (Cedar Arcade, Excavation, Paparazzi, Busking Pro) €49.99 · [Cedar Complete](https://cedarscripts.gumroad.com/l/cdr-complete) (all six) €69.99

Full store: https://cedarscripts.gumroad.com

## Licence

MIT, see `LICENSE`. The fonts Rakkas, Vollkorn, Familjen Grotesk and IBM Plex Sans Arabic are under the SIL Open Font License, see `web/fonts`.

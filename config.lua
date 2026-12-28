Config = {}

-- Language of the interface: 'auto' follows the convar ox:locale (setr ox:locale "it"), or 'en', 'it', 'ar', 'de', 'fr', 'es', 'pt-br', 'tr', 'pl', 'nl'
Config.Locale = 'auto'

-- Command that opens the designer. The same command works in the server console, see README.
Config.Command = 'fireworks'
-- Command for every player: detail, flashes, sound, countdown
Config.SettingsCommand = 'fireworksettings'

-- Who may design and start shows. One match is enough.
Config.Ace = 'cdr_fireworks.admin'                  -- add_ace group.admin cdr_fireworks.admin allow
Config.Groups = { 'admin', 'superadmin', 'god' }    -- groups of Qbox, QBCore and ESX
Config.Jobs = {}                                    -- e.g. { eventplanner = 2 } = job name and lowest grade

-- Time zone for the schedule and for New Year.
-- 'server' = clock of the machine, a city like 'Europe/Rome' or 'America/New_York' (list in server/when.lua),
-- or a fixed distance to UTC like '+01:00'. Cities follow daylight saving time.
-- Many rented servers run on UTC: set the zone of your players, or midnight comes at the wrong hour.
Config.TimeZone = 'server'

-- The New Year show. It can also be switched and changed in the designer under "Schedule";
-- a change made there is saved and wins over these values.
Config.NewYear = {
    enabled = true,
    show = 'new_year',      -- id of a show
    place = 'pier',         -- id of a place
    countdown = 600,        -- seconds before midnight when the countdown appears on every screen
}

-- Places that are always there. More can be made in the designer. Launch points about 100 to 150 m away from the audience
-- look best: the shells burst 70 to 140 m high, and nobody has to look straight up.
-- 1 to 8 launch points each, as { x =, y =, z = } or vector3(x, y, z). Track 1 of a show fires from point 1, and so on.
Config.Places = {
    {
        id = 'pier', name = 'Del Perro Pier', -- on the water, 127 m off the end of the pier
        points = {
            { x = -1910.1, y = -1348.0, z = 1.0 },
            { x = -1923.2, y = -1335.6, z = 1.0 },
            { x = -1936.3, y = -1323.3, z = 1.0 },
            { x = -1949.3, y = -1310.9, z = 1.0 },
            { x = -1962.4, y = -1298.5, z = 1.0 },
        },
    },
    {
        id = 'legion', name = 'Legion Square',
        points = {
            { x = 180.0, y = -927.0, z = 30.7 },
            { x = 195.2, y = -933.8, z = 30.7 },
            { x = 210.0, y = -940.0, z = 30.7 },
        },
    },
    {
        id = 'mazebank', name = 'Maze Bank Tower',
        points = { { x = -75.0, y = -819.0, z = 326.2 } },
    },
}

-- What each player's game may show at once. Players can choose less in their settings, never more.
Config.ViewDistance = 700.0     -- metres; effects further away are not created
Config.MaxEffects = 40          -- effects alive at once with high detail. The sparks of launches and trails come on top, at most half as many
Config.MaxEffectsLow = 14       -- the same with low detail
Config.Lights = true            -- a burst lights up its surroundings for a moment
Config.SoundDistance = 900.0    -- metres; 0 = no sound at all
Config.SoundTravels = true      -- thunder arrives later when you stand further away

-- Limits for shows, checked by the server
Config.MaxCues = 800            -- effects in one show
Config.MaxPerSecond = 30        -- effects within one second
Config.MaxLength = 600          -- seconds
Config.MaxRunning = 3           -- shows at the same time. What the schedule starts always gets its turn
Config.MaxSaved = 60            -- saved shows (places and schedule entries: the same number)

-- Rocket for players. Off by default.
Config.Rocket = {
    enabled = false,
    item = 'firework_rocket',   -- usable item, one is used up per rocket. Needs a framework. Item code: README
    command = false,            -- e.g. 'rocket' = a command without an item, for servers without a framework
    cooldown = 20,              -- seconds per player
    fuse = 4,                   -- seconds between lighting and lift-off
    effects = { 'rocket', 'peony', 'ring_rwb', 'spiral_rgw' },               -- one of these at random
    colours = { 'ffc94d', 'ff5a3c', '58d6b0', '6db7ff', 'ff8ad1', 'ffffff' }, -- for effects that take a colour
}

-- What config.lua does not say, or says in the wrong form, is filled in here. So a deleted line does not stop the script.
local DEFAULTS = {
    Locale = 'auto', Command = 'fireworks', SettingsCommand = 'fireworksettings',
    Ace = 'cdr_fireworks.admin', Groups = { 'admin', 'superadmin', 'god' }, Jobs = {},
    TimeZone = 'server', NewYear = { enabled = false, show = 'new_year', place = 'pier', countdown = 600 }, Places = {},
    ViewDistance = 700.0, MaxEffects = 40, MaxEffectsLow = 14, Lights = true, SoundDistance = 900.0, SoundTravels = true,
    MaxCues = 800, MaxPerSecond = 30, MaxLength = 600, MaxRunning = 3, MaxSaved = 60,
    Rocket = { enabled = false, item = 'firework_rocket', cooldown = 20, fuse = 4, effects = { 'rocket' }, colours = { 'ffc94d' } },
}

local function fill(config, defaults, name)
    for key, default in pairs(defaults) do
        local value = config[key]
        if type(value) ~= type(default) then
            if value ~= nil and IsDuplicityVersion() then
                print(('[cdr_fireworks] config.lua: %s.%s should be a %s, the default is used'):format(name, key, type(default)))
            end
            config[key] = default
        elseif type(key) == 'string' and type(default) == 'table' and default[1] == nil then
            fill(value, default, name .. '.' .. key)
        end
    end
end
fill(Config, DEFAULTS, 'Config')

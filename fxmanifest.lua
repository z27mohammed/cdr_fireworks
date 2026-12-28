fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'cdr_fireworks'
author 'Cedar Scripts'
description 'Firework show designer: timeline editor with live preview, synchronised shows, countdown, schedule. Qbox / QBCore / ESX / standalone. EN / IT / AR (RTL) / DE / FR / ES / PT-BR / TR / PL / NL. Support: discord.gg/N7MJxzhPAS'
version '1.1.0'
license 'MIT'

shared_scripts {
    'config.lua',
    'shared/defaults.lua',
    'shared/show.lua',
}

client_scripts {
    'client/clock.lua',
    'client/player.lua',
    'client/world.lua',
    'client/placing.lua',
    'client/main.lua',
    'client/designer.lua',
    'client/rocket.lua',
}

server_scripts {
    'bridge/server.lua',
    'server/when.lua',
    'server/store.lua',
    'server/main.lua',
    'server/schedule.lua',
    'server/rocket.lua',
    'server/api.lua',
}

ui_page 'web/index.html'

files {
    'locales/*.json',
    'web/index.html',
    'web/css/*.css',
    'web/js/*.js',
    'web/fonts/*.woff2',
}

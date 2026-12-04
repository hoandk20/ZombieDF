#!/bin/bash
# Barricade Nights cho PortMaster (ROCKNIX, ArkOS, muOS, Knulli…), chạy bằng runtime HTML5 Powerboat.

XDG_DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}

if [ -d "/opt/system/Tools/PortMaster/" ]; then
  controlfolder="/opt/system/Tools/PortMaster"
elif [ -d "/opt/tools/PortMaster/" ]; then
  controlfolder="/opt/tools/PortMaster"
elif [ -d "$XDG_DATA_HOME/PortMaster/" ]; then
  controlfolder="$XDG_DATA_HOME/PortMaster"
else
  controlfolder="/roms/ports/PortMaster"
fi

source $controlfolder/control.txt
[ -f "${controlfolder}/mod_${CFW_NAME}.txt" ] && source "${controlfolder}/mod_${CFW_NAME}.txt"
get_controls

GAMEDIR="/$directory/ports/barricadenights"
cd "$GAMEDIR"
> "$GAMEDIR/log.txt" && exec > >(tee "$GAMEDIR/log.txt") 2>&1

mkdir -p "$GAMEDIR/save"
export SDL_GAMECONTROLLERCONFIG="$sdl_controllerconfig"
export POWERBOAT_WEBPAGE=1                    # trang canvas 2D
export POWERBOAT_C2D_FALLBACK=0             # luôn vẽ trên luồng riêng (chữ đã được đệm sẵn, xem src/hh/textcache.js)
export POWERBOAT_DATA_DIR="$GAMEDIR/save"     # bản lưu (webstorage.json)
export POWERBOAT_FONT_DIR="$GAMEDIR/fonts"
export POWERBOAT_CACHE_DIR="$GAMEDIR/save/.cache"

$ESUDO chmod +x "$GAMEDIR/powerboat.aarch64"
pm_platform_helper "$GAMEDIR/powerboat.aarch64"
./powerboat.aarch64 --game "$GAMEDIR/www"

pm_finish

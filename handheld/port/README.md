# Barricade Nights (PortMaster)

Pixel-art zombie barricade defense, played fully with the gamepad. Runs on the Powerboat HTML5 runtime
(included, aarch64). Tested target: Powkiddy X35H (640×480) on ROCKNIX.

## Install

Copy `Barricade Nights.sh` and the `barricadenights` folder into `roms/ports/`, refresh the game list,
then start **Barricade Nights** from Ports.

## Controls

| Button | Night | Menus |
|---|---|---|
| Stick / D-pad | aim | move |
| A or R1 | fire (hold for auto) | select |
| B | | back |
| X | reload | |
| Y or R2 / L2 | next / previous weapon | |
| L1 | grenade | previous tab |
| R1 | | next tab |
| Start | pause | start the night, skip cutscene |
| Select + Start | quit | quit |

## Files

- `www/`: the game (HTML/JS) and its fonts (SIL Open Font License, see `www/fonts/`).
- `powerboat.aarch64`, `fonts/`, `licenses/`: the Powerboat runtime (MIT) with its third-party licenses,
  built from https://github.com/Knifethrower/powerboat plus a small patch adding canvas
  `createRadialGradient` and `ellipse`.
- `save/`: your save and settings. `log.txt`: the last run's log (send it if something goes wrong).

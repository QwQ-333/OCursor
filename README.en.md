<h1 align="center">OCursor</h1>

<p align="center">Replace the Windows mouse pointer with an animated pixel character</p>

<p align="center">
<a href="https://github.com/QwQ-333/OCursor/releases/latest/download/OCursor.exe">Download</a> · <a href="https://qwq-333.github.io/OCursor/?lang=en">Try it in your browser</a> · <a href="#custom-characters">Custom characters</a> · <a href="README.md">中文</a>
</p>

<p align="center"><img src="pictures/newyear.gif" width="820" alt="New Year: the last ten seconds are counted down, then fireworks and 2027"></p>

<p align="center"><sub>He counts down the last ten seconds of December 31 and sets off fireworks at midnight</sub></p>

The default character is Qichi, my OC, with 108 actions and nine outfits. You can also [make your own character](#custom-characters) with the blank model in this repository.

- [Download](https://github.com/QwQ-333/OCursor/releases/latest/download/OCursor.exe): Windows 10 / 11, 21 MB, double-click to run, no installation needed
- [Try it in your browser](https://qwq-333.github.io/OCursor/?lang=en): no download needed, works on phones
- Video: [YouTube](https://www.youtube.com/watch?v=I1N6xA7yy3w), [Bilibili](https://www.bilibili.com/video/BV1Ja2UzBEEv/) (Chinese), 4 min 40 s

## Cursor interactions

While the app is running, the pointer is shown as a point of light and the character follows it. He walks, runs, stops and turns with your movement, climbs through windows, and reacts to clicks, long presses, scrolling, and dragging files or windows.

<p align="center"><img src="pictures/hero.gif" width="820" alt="The character climbs through a window and hangs from the pointer during a long press"></p>

<table>
<tr>
<td align="center" width="33%"><img src="pictures/slide.gif" alt="Scroll down quickly"><br>Scroll down quickly</td>
<td align="center" width="33%"><img src="pictures/shin.gif" alt="Scroll up quickly"><br>Scroll up quickly</td>
<td align="center" width="33%"><img src="pictures/weak.gif" alt="Low battery"><br>Low battery</td>
</tr>
</table>

## Idle animations

When the mouse is not moving, the character plays idle animations such as juggling, reading and fishing. After a longer time he falls asleep. There are 108 actions in total.

<table>
<tr>
<td align="center" width="33%"><img src="pictures/fish.gif" alt="Fishing"><br>Fishing</td>
<td align="center" width="33%"><img src="pictures/shadow.gif" alt="Shadow puppets"><br>Shadow puppets</td>
<td align="center" width="33%"><img src="pictures/bed.gif" alt="Sleeping"><br>Sleeping</td>
</tr>
</table>

## Outfits

Nine outfits: Everyday, Raincoat, Cape, Winter, Pajamas, Summer, Finale, New Year and Dinosaur Pajamas. Choose one in the tray menu, or let the app switch by season and time of day.

<p align="center"><img src="pictures/wear.gif" width="640" alt="Nine outfits"></p>

## Break reminder

After a set time of continuous use, the character leaves the pointer and takes a break for a little over half a minute. There is no sound and no pop-up, and the mouse keeps working as usual. Move the pointer onto him to end the break early. The default interval is 1 hour. You can change it or turn it off in the tray menu.

<p align="center"><img src="pictures/break.gif" width="640" alt="Break reminder: looking out of the window, listening to music, exercising"></p>

## Custom characters

The `kit/` folder contains a blank model with all 108 actions finished. Edit `character.js` to create a new character. One character is about 4,800 frames, generated automatically. This takes from a few minutes to a little over ten minutes.

1. Click Code, choose Download ZIP, and extract the files.
2. Install [Node.js](https://nodejs.org) 18 or later.
3. Give the whole folder and a picture of your character to an AI that can view images and run commands. Ask it to read `kit/说明-给AI看.md` (in Chinese), edit `kit/character.js`, and check the result with `node kit/preview.mjs`.
4. When the preview looks right, run `node kit/bake.mjs`.
5. Put `character.png` and `character.json` in the same folder as the app.

Body proportions are fixed. Wings can be added but do not flap.

<p align="center"><img src="pictures/oc.png" width="760" alt="Left: character sheet. Right: the character made with the blank model"></p>

<p align="center"><img src="pictures/banner.gif" width="820" alt="Qichi, the blank model and two example characters"></p>

## First run

The app is not code-signed, so your browser and Windows may show warnings. If the browser says the file is not commonly downloaded, open the “…” menu next to it, choose “Keep”, then “Show more” and “Keep anyway”. If Windows shows “Windows protected your PC”, click “More info”, then “Run anyway”. If there is no “More info” option, Smart App Control is on and the app cannot run on that computer. Use the browser version instead. There is no macOS version yet.

## Privacy

- The app reads the mouse position, buttons, wheel and pointer type, the position, size and type of the windows on screen, the time since your last input, the battery level, and the system date and time.
- It does not read what you type or what is inside your windows, and it does not connect to the internet.
- The character is hidden and the system pointer is restored while a full-screen game is running.
- The character appears in screenshots and recordings by default. You can turn this off in the tray menu.

## Quit and uninstall

Click the tray icon and choose “Exit”. The original pointer is restored automatically. To uninstall, turn off “Start with Windows”, exit the app, and delete the file.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md#english). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

The code is released under the [MIT License](LICENSE). Qichi’s name, design and images are not covered by it. See [CHARACTER.md](CHARACTER.md). Characters you make with the blank model belong to you.

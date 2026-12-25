# Hidamari 陽だまり町

**[Play it in your browser](https://sripathy914.github.io/hidamari-town/)** (about 15 MB, nothing to install)

[![Hidamari, a hand-painted Japanese town in autumn](docs/cover.jpg)](https://sripathy914.github.io/hidamari-town/)

The Great Sky Koi fell asleep one evening, and it has been summer ever since. Climb the roofs, glide over the town with a paper umbrella, gather lights, and ring the four bells that bring the seasons back.

On the way you can help the people of the town, race through wind rings, fish, take photos, and ride the bus, the train and the Ferris wheel. At the end you ride the Sky Koi itself.

| | |
|---|---|
| ![Running over the roofs](docs/roofs.jpg) | ![Autumn arrives](docs/autumn.jpg) |
| ![Gliding over the town in winter](docs/winter.jpg) | ![The old cherry tree in spring](docs/spring.jpg) |
| ![The lantern festival](docs/festival.jpg) | ![Fireworks around the Sky Koi](docs/koi.jpg) |

## The Adventure Club

Akane, Riku, Daigo, Mio, little Nila and Mochi the dog walk, climb and glide through the town with you. They are played by the game, so it all works alone and offline. Press G and fly off together to twelve places that are on no map, each with its own adventure:

![The twelve places](docs/adventures.jpg)

Tiptoe after lost fox cubs, race sleds down a mountain, glide between islands in the sky, solve a temple's riddles, swim to a coral palace, ride a runaway mine cart, dig for treasure, play red light green light with a giant daruma, shrink to the size of a beetle, guide boats home through a storm, play hide and seek in a maple valley, and draw pictures between the stars. Every place hides three golden cranes and gives you a new umbrella.

## Controls

| Key | What it does |
|---|---|
| W A S D | Walk |
| Mouse | Look around |
| Shift | Run |
| Space | Jump; hold it at a wall to climb |
| E | Talk, sit, ride |
| M | Map |
| G | Adventure Club |
| Esc | Menu |

Touch screens and gamepads work too. A computer with Chrome or Edge gives the best picture. The game saves in your own browser.

## Run it yourself

You need [Node.js](https://nodejs.org) 20 or newer.

```
git clone https://github.com/sripathy914/hidamari-town.git
cd hidamari-town
npm install
npm start
```

Then open http://localhost:5178. The finished game is one file, `dist/hidamari.html`, which also works offline.

## How it is made

The game is plain JavaScript with [three.js](https://threejs.org) and its own renderer. The town, the textures, the people and their faces are all made by code when the game starts. [NOTES.md](NOTES.md) explains where everything is and the rules the code follows.

Ideas, bug reports and pull requests are welcome. Every change on `main` goes live on the play page by itself.

## Licence

The code is under the [MIT License](LICENSE). The music, sounds and animal models come from other people and keep their own licences: see [CREDITS.md](CREDITS.md). If you share a version with the music in it, keep the credit to Scott Buckley (CC BY 4.0).

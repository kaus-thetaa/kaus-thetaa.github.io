# Neural network design archive

[Open the preserved source](https://github.com/kaus-thetaa/kaus-thetaa.github.io/tree/717f51f83f60afe74b284632c16363b5b00966c6) · Git tag `archive/neural-design`

This snapshot keeps the original neural hero together with the later orbital map and interactive playground. The shipped portfolio moved to a wave and a field-to-project map to keep the focus on real work. The screenshots below came from running the archived version. The current portfolio loads none of these files.

## The hero network

![The particle name and the connected layers beside it](neural-hero.jpg)

[The hero renderer](https://github.com/kaus-thetaa/kaus-thetaa.github.io/blob/717f51f83f60afe74b284632c16363b5b00966c6/js/sculpture.js) placed 24 nodes in five layers of 4, 7, 7, 4 and 2. A small depth offset gave each point a position in 3D. Moving the pointer changed the target rotation and tilt. Each frame closed 8% of the remaining gap, then projected the points onto a 2D canvas.

Every node connected to all nodes in the next layer. While the hero was visible, a pulse moved across those connections every six seconds. The animation used a 1.5-second cycle and lit each successive layer. Reduced motion kept a static view. This was an illustration of information flow with no inference or training.

## The orbital project map

![Six project links around a green point cloud](project-orbit.jpg)

[The map renderer](https://github.com/kaus-thetaa/kaus-thetaa.github.io/blob/717f51f83f60afe74b284632c16363b5b00966c6/js/constellation.js#L187-L291) sampled 80 points on each of 36 latitude rings. Trigonometric offsets rippled the surface as it rotated. Depth changed the brightness of the dots. Three elliptical paths carried small lights.

The six project links were ordinary HTML anchors. The canvas drew curved paths to their measured positions. Hover or keyboard focus emphasized a path. Selecting a link opened a case-study preview and the back button restored focus. The compact layout moved the links under the sphere.

## The interactive network

![A draggable input plane, two hidden layers and the resulting score](dnn-playground.jpg)

The **DNN playground** switch opened a [fixed-weight classifier](https://github.com/kaus-thetaa/kaus-thetaa.github.io/blob/717f51f83f60afe74b284632c16363b5b00966c6/js/constellation.js#L3-L132). Dragging the point or moving either keyboard-accessible slider recomputed the values shown on the nodes.

1. Two inputs supplied coordinates from −1 to 1.
2. Four ReLU units split each coordinate into its positive and negative parts.
3. Two units added the pairs to obtain `|x|` and `|y|`. Their sum was rounded to hundredths to match the sliders.
4. The output was `1 / (1 + exp(8 × (sum − 0.9)))`. A score of at least 0.5 meant the point was on or inside the diamond.

The default point `(0.36, 0.21)` scored 0.933. Moving X to 1 changed the result to 0.077 and flipped the label to **Outside**. These are computed examples with hand-set weights. They say nothing about the accuracy of a trained model.

## Run the archived site locally

From a clone of the portfolio, export the tag into a temporary directory. This leaves the current branch and working files untouched.

```sh
git fetch origin tag archive/neural-design
preview_dir=$(mktemp -d)
git archive archive/neural-design | tar -x -C "$preview_dir"
python3 -m http.server 8184 --bind 127.0.0.1 --directory "$preview_dir"
```

Open [the archived hero](http://127.0.0.1:8184/?motion=on) or [the map and playground](http://127.0.0.1:8184/?motion=on#network). Omit the motion query to respect the browser preference. Stop the server with Ctrl+C.

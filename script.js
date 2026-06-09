// html and canvas setup
const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// Important: keep this matched with your camera size
canvas.width = 1280;
canvas.height = 720;


// tone.js setup
let synth;

function createInstrument(type) {
  // Disconnect old synth before creating a new one
  if (synth) {
    synth.disconnect();
  }

  // Default synth sound
  if (type === "default") {
    synth = new Tone.PolySynth(Tone.Synth, {
      envelope: {
        release: 3.5
      }
    }).toDestination();
  }

  // bass sine synth
  else if (type === "soft") {
    const softFilter = new Tone.Filter({
      frequency: 900,
      type: "lowpass",
      rolloff: -12
    }).toDestination();

    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: "sine"
      },
      envelope: {
        attack: 0.15,
        decay: 0.3,
        sustain: 0.45,
        release: 3.5
      }
    }).connect(softFilter);

    synth.volume.value = -18;
  }

  // Bell-like synth
  else if (type === "bell") {
    synth = new Tone.PolySynth(Tone.FMSynth, {
      envelope: {
        attack: 0.01,
        decay: 0.5,
        sustain: 0.2,
        release: 3.5
      }
    }).toDestination();
  }

  // Organ-like synth
  else if (type === "organ") {
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: "square"
      },
      envelope: {
        attack: 0.02,
        decay: 0.1,
        sustain: 1,
        release: 3.5
      }
    }).toDestination();
  }

  // Stylophone-style synth 
  else if (type === "stylophone") {
    const stylophoneFilter = new Tone.Filter({
      frequency: 2200,
      type: "bandpass",
      Q: 6
    }).toDestination();

    const distortion = new Tone.Distortion({
      distortion: 0.25,
      wet: 0.25
    }).connect(stylophoneFilter);

    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: "square"
      },
      envelope: {
        attack: 0.005,
        decay: 0.03,
        sustain: 0.85,
        release: 3.5
      }
    }).connect(distortion);

    synth.volume.value = -18;
  }

  // Overall instrument volume
  synth.volume.value = -8;
}

// start with default instrument
createInstrument("default");


let currentNotes = [];
let lastChordKey = "";
let handMissingFrames = 0;


//delay before play
let candidateChordKey = "";
let candidateFrames = 0;
const REQUIRED_HOLD_FRAMES = 1.5;


//music areas
const rootNotes = ["F", "D", "C", "E", "G", "A", "B"];
const chordTypes = ["maj7", "aug", "m7", "7", "m", "dim", "sus4"];

const TOP_AREA_END = canvas.height * 0.35;
const OFF_AREA_START = canvas.height * 0.35;
const OFF_AREA_END = canvas.height * 0.55;
const BOTTOM_AREA_START = canvas.height * 0.55;

// chord formulas
const chordFormulas = {
  major: [0, 4, 7],
  maj7: [0, 4, 7, 11],
  aug: [0, 4, 8],
  dim: [0, 3, 6],
  m7: [0, 3, 7, 10],
  sus4: [0, 5, 7],
  m: [0, 3, 7],
  "7": [0, 4, 7, 10]
};

// chromatic notes
const noteOrder = [
  "C", "C#", "D", "D#", "E", "F",
  "F#", "G", "G#", "A", "A#", "B"
];


// note creation
function buildChord(root, type) {
  const formula = chordFormulas[type];
  const rootIndex = noteOrder.indexOf(root);
  const notes = [];

  // octave
  const rootOctaveMap = {
    C: 4,
    D: 3,
    E: 3,
    F: 3,
    G: 3,
    A: 3,
    B: 3,
  };

  const baseOctave = rootOctaveMap[root];

  for (let interval of formula) {
    const noteIndex = rootIndex + interval;
    const noteName = noteOrder[noteIndex % 12];

    let octave = baseOctave;

    if (noteIndex >= 12) {
      octave = baseOctave + 1;
    }

    notes.push(noteName + octave);
  }

  return notes;
}



// play of pointed chord

function playChord(root, type) {
  const chordKey = root + "-" + type;

  // no chord repeat 
  if (chordKey === lastChordKey) return;

  // release old notes
  if (currentNotes.length > 0) {
    synth.triggerRelease(currentNotes);
  }

  // create and play new notes
  currentNotes = buildChord(root, type);
  synth.triggerAttack(currentNotes);

  lastChordKey = chordKey;

  console.log("Playing:", chordKey, currentNotes);
}


// chord delay
function requestChord(root, type) {
  const chordKey = root + "-" + type;

  if (chordKey === lastChordKey) return;

  if (chordKey === candidateChordKey) {
    candidateFrames++;
  } else {
    candidateChordKey = chordKey;
    candidateFrames = 1;
  }

  if (candidateFrames >= REQUIRED_HOLD_FRAMES) {
    playChord(root, type);
    candidateFrames = 0;
  }
}



// smooth chord fade
function stopChordSmoothly() {
  if (currentNotes.length > 0) {
    synth.triggerRelease(currentNotes);
    currentNotes = [];
    lastChordKey = "";
  }
}

function drawRoundedRect(x, y, w, h, radius, strokeStyle, fillStyle = null, lineWidth = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);

  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  ctx.lineWidth = 1;
}

// visual panel
function drawZones() {
  const zoneWidth = canvas.width / rootNotes.length;

  // Dark overlay for readability
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top root-note panel
  drawRoundedRect(
    25,
    25,
    canvas.width - 50,
    TOP_AREA_END - 45,
    28,
    "rgba(255,255,255,0.22)",
    "rgba(0,0,0,0.18)",
    2
  );

  // Draw root note labels
  for (let i = 0; i < rootNotes.length; i++) {
    const x = i * zoneWidth;

    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;

    // Vertical separator line
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(x, 35);
      ctx.lineTo(x, TOP_AREA_END - 30);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "bold 42px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(rootNotes[i], x + zoneWidth / 2, TOP_AREA_END / 2);
  }

  // Middle neutral panel
  drawRoundedRect(
    80,
    OFF_AREA_START + 15,
    canvas.width - 160,
    OFF_AREA_END - OFF_AREA_START - 30,
    45,
    "rgba(255,255,255,0.18)",
    "rgba(0,0,0,0.10)",
    3
  );

  // Bottom chord-type panel
  drawRoundedRect(
    25,
    BOTTOM_AREA_START + 25,
    canvas.width - 50,
    canvas.height - BOTTOM_AREA_START - 50,
    28,
    "rgba(255,255,255,0.22)",
    "rgba(0,0,0,0.18)",
    2
  );

  // Draw chord type labels
  for (let i = 0; i < chordTypes.length; i++) {
    const x = i * zoneWidth;

    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;

    // Vertical separator line
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(x, BOTTOM_AREA_START + 40);
      ctx.lineTo(x, canvas.height - 40);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "bold 34px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      chordTypes[i],
      x + zoneWidth / 2,
      BOTTOM_AREA_START + (canvas.height - BOTTOM_AREA_START) / 2
    );
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

//pointer to selected area
function detectRoot(x, y) {
  if (y > TOP_AREA_END) return null;

  const index = Math.floor(x / (canvas.width / rootNotes.length));
  return rootNotes[Math.max(0, Math.min(index, rootNotes.length - 1))];
}

function detectChordType(x, y) {
  if (y < BOTTOM_AREA_START) return null;

  const index = Math.floor(x / (canvas.width / chordTypes.length));
  return chordTypes[Math.max(0, Math.min(index, chordTypes.length - 1))];
}

function isInOffArea(y) {
  return y >= OFF_AREA_START && y <= OFF_AREA_END;
}

function resetCandidateChord() {
  candidateChordKey = "";
  candidateFrames = 0;
}



// for checking if finger is pointing
function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function isFingerExtended(hand, tipId, pipId, wristId = 0) {
  const wrist = hand[wristId];
  const tip = hand[tipId];
  const pip = hand[pipId];

  return distance(wrist, tip) > distance(wrist, pip);
}

function isClearIndexPointing(hand) {
  const indexExtended = isFingerExtended(hand, 8, 6);
  const middleExtended = isFingerExtended(hand, 12, 10);
  const ringExtended = isFingerExtended(hand, 16, 14);
  const pinkyExtended = isFingerExtended(hand, 20, 18);

  return indexExtended && !middleExtended && !ringExtended && !pinkyExtended;
}

// to analyze frame from mediaPipe

function onResults(results) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Mirror web cam
  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(results.image, -canvas.width, 0, canvas.width, canvas.height);
  ctx.restore();

  // UI 
  drawZones();

  // when MediaPipe detects hands
  if (results.multiHandLandmarks.length > 0) {
    handMissingFrames = 0;

    let selectedRoot = null;
    let selectedType = null;
    let pointerInOff = false;

    // Loop hand detection
    for (let i = 0; i < results.multiHandLandmarks.length; i++) {
      const hand = results.multiHandLandmarks[i];

      // MediaPipe landmarks
      const thumbTip = hand[4];
      const indexTip = hand[8];

      // hands check
      const clearPointing = isClearIndexPointing(hand);

      // Mediapipe coordinated to dot in screen
      const thumbX = canvas.width - (thumbTip.x * canvas.width);
      const thumbY = thumbTip.y * canvas.height;

      const indexX = canvas.width - (indexTip.x * canvas.width);
      const indexY = indexTip.y * canvas.height;

      // dotted lines from thumb to index finger
      ctx.beginPath();
      ctx.setLineDash([10, 10]);
      ctx.moveTo(thumbX, thumbY);
      ctx.lineTo(indexX, indexY);
      ctx.strokeStyle = clearPointing
        ? (i === 0 ? "rgba(255, 0, 0, 0.8)" : "rgba(0, 255, 255, 0.8)")
        : "rgba(150, 150, 150, 0.4)";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw thumb dot
      ctx.beginPath();
      ctx.arc(thumbX, thumbY, 7, 0, Math.PI * 2);
      ctx.fillStyle = clearPointing
        ? (i === 0 ? "rgba(255, 0, 0, 0.7)" : "rgba(0, 255, 255, 0.7)")
        : "rgba(150, 150, 150, 0.4)";
      ctx.fill();

      // Draw index pointer
      ctx.beginPath();
      ctx.arc(indexX, indexY, 15, 0, Math.PI * 2);
      ctx.fillStyle = clearPointing
        ? (i === 0 ? "red" : "cyan")
        : "rgba(150, 150, 150, 0.5)";
      ctx.fill();

      // off pointer if blurry
      if (!clearPointing) {
        continue;
      }

      // index finger for the pointer
      const x = indexX;
      const y = indexY;

      // pointer check
      if (isInOffArea(y)) {
        pointerInOff = true;
        continue;
      }

      // chord detection
      const root = detectRoot(x, y);
      const type = detectChordType(x, y);

      if (root !== null) {
        selectedRoot = root;
      }

      if (type !== null) {
        selectedType = type;
      }
    }

    // neutral area
    if (pointerInOff && selectedRoot === null && selectedType === null) {
      resetCandidateChord();
      stopChordSmoothly();
      return;
    }

    // major chords with minor chords
    if (selectedRoot !== null && selectedType !== null) {
      requestChord(selectedRoot, selectedType);
    }

    // major chords
    else if (selectedRoot !== null) {
      requestChord(selectedRoot, "major");
    }

    // sound stop
    else {
      resetCandidateChord();
      stopChordSmoothly();
    }

  }

  //no hands on cam
  else {
    handMissingFrames++;
    resetCandidateChord();

    if (handMissingFrames > 2) {
      stopChordSmoothly();
    }
  }
}

//for hand tracking

const hands = new Hands({
  locateFile: file => {
    // Loads MediaPipe model files from CDN
    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
  }
});

hands.setOptions({
  maxNumHands: 2,
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.7
});

// mediaPipe to onresults()
hands.onResults(onResults);


//camera to mediaPipe

const camera = new Camera(video, {
  onFrame: async () => {
    await hands.send({ image: video });
  },
  width: 1280,
  height: 720
});

camera.start();


//dropdown

document.getElementById("instrumentSelect").addEventListener("change", (event) => {
  stopChordSmoothly();
  createInstrument(event.target.value);
});


document.body.addEventListener("click", async () => {
  await Tone.start();
});
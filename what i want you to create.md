Yes. I would actually reconsider **Manim as the primary visualization engine** for Clippy, particularly for the hackathon.

Manim is excellent for creating mathematical animations like 3Blue1Brown, but Clippy has slightly different requirements:

- Explanations should appear quickly after selecting content.
- Animations should be generated dynamically.
- Users should be able to interact with the visualization.
- The system should support mathematics, physics, computer science and research concepts.
- The infrastructure should be relatively easy to build and deploy.

Generating and rendering a separate Python video for every request could introduce unnecessary complexity.

**Instead, I would make Clippy browser-native, with animated explanations that behave like videos but are actually interactive web experiences.**

## **1. Alternatives to Manim**

| Technology                                                                    | Best for                                | Relative development effort | Server-side rendering required?        |
| ----------------------------------------------------------------------------- | --------------------------------------- | --------------------------- | -------------------------------------- |
| [Manim](https://www.manim.community/?utm_source=chatgpt.com)                  | High-quality mathematical videos        | High                        | Yes, for conventional video generation |
| [Motion Canvas](https://motioncanvas.io/?utm_source=chatgpt.com)              | 3Blue1Brown-style vector animations     | Medium                      | No, for browser previews               |
| [Motion](https://motion.dev/?utm_source=chatgpt.com) (formerly Framer Motion) | Dynamic SVG and React animations        | Low                         | No                                     |
| [JSXGraph](https://jsxgraph.org/?utm_source=chatgpt.com)                      | Interactive mathematical visualizations | Low–medium                  | No                                     |
| [Matter.js](https://brm.io/matter-js/?utm_source=chatgpt.com)                 | Interactive physics simulations         | Medium                      | No                                     |
| [Three.js](https://threejs.org/?utm_source=chatgpt.com)                       | Interactive 3D visualizations           | Medium–high                 | No                                     |

Motion Canvas is probably the closest alternative to Manim in terms of producing educational animations. It is a TypeScript-based animation library with real-time previews and voice-over synchronization capabilities.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub



However, for our use case, I would choose something even simpler.

## **2. My recommended approach: React + SVG + Motion**

Instead of generating an MP4, we generate a **structured, playable visual lesson**.

The user still gets:

- Play and pause.
- Animated diagrams.
- Step-by-step explanations.
- A timeline.
- Mathematical equations.
- Replay and playback speed.
- Optional voice narration.
- Interactive elements.

Motion supports SVG animation, path drawing, transformations and animation sequences directly in the browser.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://motion.dev\&sz=32)

Motion for React+1



For mathematical graphs and interactive geometry, we can additionally use JSXGraph, which supports interactive plots, surfaces, vector fields and draggable mathematical constructions.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://jsxgraph.org\&sz=32)

Documentation



## **3. What the Explain mode could look like**

Here is an illustrative step-based lesson on Newton's second law.

**Clippy — Visual lesson**

1 / 4

## **Meet the object**

Consider a stationary object with a mass of 5 kg.

&#x20;Previous

Next&#x20;

Interactive storyboard prototype. The shipped product would animate transitions and support automatic playback.

The actual product would generate lessons like this dynamically based on the selected content.

## **4. The most important architectural decision**

We should **not build separate AI systems for animation and simulation**.

Instead, we generate a single structured representation of the concept and use it for both.

**Highlighted text / selected diagram**

**Multimodal LLM**

Understands the selected concept

**Concept specification (JSON)**

Objects, equations, variables, relationships, scenes and assumptions

**Explain**

Animated lesson renderer

React + SVG + Motion

**Try yourself**

Interactive simulation renderer

React + JavaScript

For example, the AI could return something like:

```
{
  "concept": "Newton's Second Law",
  "model": "linear_motion",
  "equation": "F = ma",
  "parameters": {
    "mass": 5,
    "force": 20,
    "initialVelocity": 0
  },
  "assumptions": [
    "Frictionless horizontal surface",
    "Constant applied force"
  ],
  "scenes": [
    {
      "action": "introduce_object",
      "duration": 3
    },
    {
      "action": "show_force_vector",
      "duration": 4
    },
    {
      "action": "derive_acceleration",
      "duration": 5
    },
    {
      "action": "animate_motion",
      "duration": 6
    }
  ],
  "interactiveControls": [
    "mass",
    "force"
  ]
}
```

Our rendering engine interprets this specification.

This means the AI generates the educational content and configuration, while our application controls the rendering and calculates the supported mathematical behaviour.

We avoid executing arbitrary AI-generated code.

## **5. Build reusable visual primitives**

Rather than writing an entirely different visualization for every topic, create a library of reusable elements.

| Primitive                | Applications                             |
| ------------------------ | ---------------------------------------- |
| Objects and shapes       | Physics, geometry, biology               |
| Vectors and arrows       | Forces, gradients, vector mathematics    |
| Coordinate systems       | Calculus, statistics, physics            |
| Function graphs          | Mathematics, economics, machine learning |
| Nodes and connections    | Neural networks, algorithms, research    |
| Equation transformations | Mathematical derivations                 |
| Particles                | Physics, chemistry                       |
| Sliders and controls     | Interactive experiments                  |
| Text annotations         | All educational concepts                 |
| Animation timelines      | Step-by-step lessons                     |

Combining these primitives gives us flexibility without building a new rendering engine for every concept. We will still need validated mathematical models for each supported simulation family.

## **6. Final technology stack**

I would revise our previous PRD's technology stack to this:

| Component               | Final choice                                          |
| ----------------------- | ----------------------------------------------------- |
| Browser extension       | Chrome Manifest V3                                    |
| Frontend                | React + TypeScript + Vite                             |
| Clippy character        | Animated SVG                                          |
| Educational animation   | Motion + SVG                                          |
| Interactive simulations | React + JavaScript                                    |
| Mathematical graphs     | JSXGraph                                              |
| Mathematical equations  | KaTeX                                                 |
| Physics engine          | Custom equations initially; Matter.js later if needed |
| AI                      | Multimodal LLM with structured outputs                |
| Backend                 | Node.js + Express                                     |
| Validation              | Zod                                                   |
| Voice narration         | Optional browser speech synthesis                     |
| PDF support             | PDF.js                                                |
| Development             | Kiro                                                  |

### **Things we can eliminate from the initial version**

- Python backend.
- Manim rendering workers.
- FFmpeg.
- Video storage infrastructure.
- Video-rendering queues.
- Docker-based animation execution environments.
- Multiple AI agents.

This should substantially reduce implementation complexity. I haven't benchmarked the proposed architecture, so I would not promise a particular generation speed yet.

## **7. Development priorities**

**Implementation checklist**

0/9

Build Clippy's floating browser interface

Capture highlighted text and its source

Send selected context to the AI

Generate and validate structured concept JSON

Build the animated lesson renderer

Build the interactive simulation renderer

Connect Explain and Try yourself modes

Add diagram selection and PDF support

Polish the UI and test the complete workflow

## **8. What I would ultimately build**

**Clippy — Turn anything you read into something you can explore.**

The user highlights content. Clippy understands exactly what has been selected. It offers two options:

## **Explain**

An automatically generated animated lesson that breaks down the concept visually, step by step.

Watch and understand.

## **Try yourself**

A personalized interactive experiment where students manipulate variables and observe the results.

Experiment and discover.

**I would keep Manim as a future optional export engine, not a core dependency.** If users eventually want to download a high-quality educational video, Manim could serve that purpose.

For Kiroween, browser-native animations and simulations give us a simpler path to a working product without sacrificing the defining experience.

I would treat this architecture as superseding the Manim-based architecture in our previous PRD. The existing DOCX has not been updated yet.
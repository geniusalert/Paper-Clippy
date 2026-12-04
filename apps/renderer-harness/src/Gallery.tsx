import {
  Annotation,
  Arrow,
  Axes,
  FunctionCurve,
  KatexBlock,
  NodeGraph,
  Particles,
  Shape,
  SvgDefs,
} from '@paper-clippy/renderers';
export function Gallery() {
  return (
    <section aria-label="Primitive gallery">
      <h2>Visual primitives</h2>
      <svg viewBox="0 0 800 420" role="img" aria-label="Clean and sketched SVG primitives">
        <SvgDefs />
        <g>
          <text x="30" y="30">
            Clean
          </text>
          <Shape kind="rect" x={30} y={55} width={100} height={60} label="Object" />
          <Shape kind="circle" cx={190} cy={85} label="Node" />
          <Arrow x1={240} y1={85} x2={360} y2={85} label="vector" />
          <Axes x={30} y={350} width={320} height={180} />
          <FunctionCurve
            points={[
              { x: 40, y: 330 },
              { x: 110, y: 270 },
              { x: 180, y: 300 },
              { x: 260, y: 200 },
              { x: 340, y: 230 },
            ]}
          />
        </g>
        <g transform="translate(400 0)">
          <text x="30" y="30">
            Seeded sketch
          </text>
          <Shape
            kind="rect"
            x={30}
            y={55}
            width={100}
            height={60}
            label="Object"
            sketch={1}
            seed={7}
          />
          <Shape kind="circle" cx={190} cy={85} label="Node" sketch={1} seed={8} />
          <Arrow x1={240} y1={85} x2={360} y2={85} label="vector" sketch={1} seed={9} />
          <NodeGraph
            nodes={[
              { id: 'a', x: 70, y: 220 },
              { id: 'b', x: 190, y: 170 },
              { id: 'c', x: 310, y: 230 },
            ]}
            edges={[
              { from: 'a', to: 'b' },
              { from: 'b', to: 'c' },
            ]}
          />
          <Particles
            points={[
              { x: 90, y: 320 },
              { x: 130, y: 300 },
              { x: 170, y: 330 },
              { x: 210, y: 290 },
            ]}
          />
          <Annotation x={250} y={330}>
            annotation
          </Annotation>
        </g>
      </svg>
      <div className="equation-gallery">
        <KatexBlock latex="F_{net}=ma" />
      </div>
    </section>
  );
}

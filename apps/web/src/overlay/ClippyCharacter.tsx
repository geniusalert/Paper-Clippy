export type ClippyState = 'idle' | 'listening' | 'thinking' | 'talking';

const stateLabels: Record<ClippyState, string> = {
  idle: 'Clippy is ready',
  listening: 'Clippy is listening',
  thinking: 'Clippy is thinking',
  talking: 'Clippy is talking',
};

export function ClippyCharacter({
  state,
  reducedMotion = false,
}: {
  state: ClippyState;
  reducedMotion?: boolean;
}) {
  return (
    <svg
      className={`clippy-character clippy-character--${state}${reducedMotion ? ' reduce-motion' : ''}`}
      viewBox="0 0 110 120"
      role="img"
      aria-label={stateLabels[state]}
      data-state={state}
    >
      <path className="clippy-shadow" d="M21 108c12 8 58 8 71-1" />
      <path
        className="clippy-wire"
        d="M72 99c23-11 28-38 25-59C94 17 77 8 58 10 37 11 18 29 17 53c-2 30 16 48 38 47 20-1 32-18 31-38-1-19-14-31-29-30-16 1-27 14-26 31 1 12 8 22 18 24"
      />
      <g className="clippy-face">
        <ellipse className="clippy-eye" cx="52" cy="48" rx="6" ry="8" />
        <ellipse className="clippy-eye" cx="72" cy="47" rx="6" ry="8" />
        <circle cx="54" cy="49" r="2.3" />
        <circle cx="70" cy="48" r="2.3" />
        <path className="clippy-brow" d="M44 38c5-4 10-4 15-1M66 36c5-3 10-2 14 1" />
        <path
          className="clippy-mouth"
          d={state === 'talking' ? 'M56 64q7 8 14 0q-7 15-14 0' : 'M56 65q7 6 14-1'}
        />
      </g>
      {state === 'listening' && (
        <path className="clippy-wave" d="M88 47q9 8 0 16M94 42q15 13 0 27" />
      )}
      {state === 'thinking' && (
        <g className="clippy-dots">
          <circle cx="91" cy="23" r="3" />
          <circle cx="100" cy="14" r="4" />
          <circle cx="105" cy="3" r="5" />
        </g>
      )}
    </svg>
  );
}

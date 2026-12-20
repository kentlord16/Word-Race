/** Two layers of rooftops frame the lobby without moving during play. */
const streets = [
  [120, 80, 65, 144, 110, 98, 133, 79, 44, 92, 58, 74, 134, 86, 144, 87, 155, 122, 87, 130],
  [108, 90, 165, 69, 100, 46, 55, 42, 55, 87, 51, 32, 54, 74, 52, 106, 85, 140, 115, 69],
];

export function Skyline() {
  return (
    <div className="skyline" aria-hidden="true">
      <svg viewBox="0 0 1200 245" preserveAspectRatio="none">
        <defs>
          <pattern id="city-windows" width="15" height="24" patternUnits="userSpaceOnUse">
            <rect x="4" width="7" height="13" rx="3" fill="#fbceff" />
          </pattern>
        </defs>
        {streets.map((street, j) => (
          <g key={j} fill={j ? '#301382' : '#6735c6'} opacity={j ? .82 : .52}>
            {street.map((height, i) => (
              <g key={i} transform={`translate(${i * 60 - (j ? 4 : 19)} ${245 - height})`}>
                {height > 115 && <path d="M13 1v-18q0-6 6-6h12v-25a2 2 0 0 1 4 0v25h13q6 0 6 6V1z" />}
                <rect width="71" height={height + 18} rx="10" />
                <rect x="2" y="9" width="56" height={height} fill="url(#city-windows)" opacity={i % 3 ? .13 : .24} />
              </g>
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}

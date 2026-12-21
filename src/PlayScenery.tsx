import { memo, type CSSProperties } from 'react';
import { Icon } from './Icon';
import { styleOf } from './towerStyles';
import './play-scenery.css';

// One floor for each solve. An endless climb keeps its seven newest floors in view.
// This is deliberately independent of the answers, guesses and race clock.
export const PlayScenery = memo(function PlayScenery({ tower, height, styleId }: {
  tower: boolean; height: number; styleId?: string;
}) {
  if (!tower) return <NightCircuit />;
  const colors = styleOf(styleId);
  const floors = Math.min(7, height);
  return (
    <div className="play-horizon valley" aria-hidden="true">
      <svg className="foothills" viewBox="0 0 1400 420" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ridge" x2="0" y2="1">
            <stop stopColor="#e3cbff" stopOpacity=".63" /><stop offset="1" stopColor="#9586fe" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path fill="url(#ridge)" d="M0 85Q66 148 134 77Q186 16 233 92L360 243L432 193L621 317L863 262L926 281L1105 121L1161 155L1264 25Q1309 -25 1346 44L1400 120V420H0Z" />
        <path fill="#7166de" d="M0 273Q65 188 90 197Q181 244 209 218L303 99Q335 68 383 136L490 312L784 372L989 303L1053 216Q1107 126 1188 209L1372 103L1400 121V420H0Z" />
        <path fill="#5747ba" d="M0 99Q39 83 99 145Q164 208 225 267Q323 209 420 270L755 420L979 366L1077 257Q1166 185 1226 257Q1351 181 1400 188V420H0Z" />
        <path fill="#372091" d="M0 296Q115 258 212 347Q296 269 429 356L685 420L947 391L1096 312Q1239 385 1400 242V420H0Z" />
      </svg>
      <div className="distant-peak">
        <Icon name="cloudcastle" className="hill-castle" />
        <Icon name="cloud" className="castle-cloud" />
        <Icon name="balloon" className="sky-ride" />
        <Icon name="cloud" className="high-cloud" />
      </div>
      <div className="builder-isle">
        <Icon name="cloud" className="isle-cloud" />
        <Icon name="pine" className="isle-tree" />
        <Icon name="tree" className="isle-tree second" />
        <div className="isle-rock" />
        <div className="isle-grass" />
        <div className="isle-tower">
          {Array.from({ length: floors }, (_, n) => {
            const index = (height - floors + n) % colors.bricks.length;
            return (
              <span key={height - floors + n} className="isle-storey" style={{
                '--floor': colors.bricks[index], '--lip': colors.lips[index], width: (100 - n * 6) + '%',
              } as CSSProperties}><i /><i /><i /></span>
            );
          })}
          <span className="isle-roof" style={{ width: (104 - floors * 6) + '%' }}>
            <Icon name="flag" />
            <Icon name={height ? 'buddy-cheer' : 'buddy'} key={height} />
          </span>
        </div>
      </div>
    </div>
  );
});

const towers = [132, 206, 171, 113, 85, 156, 90, 118, 63, 51, 92, 75, 63, 61, 49, 75, 65, 73, 68, 96, 131, 91, 120, 213, 163, 108, 188, 226];
function NightCircuit() {
  return (
    <div className="play-horizon night-circuit" aria-hidden="true">
      <svg viewBox="0 0 1400 640" preserveAspectRatio="none">
        <defs>
          <pattern id="tower-lights" width="29" height="42" patternUnits="userSpaceOnUse">
            <path fill="#a1bffd" d="M3 3h6v5H3zm14 0h6v5h-6zm0 13h6v5h-6zM3 29h6v5H3z" opacity=".48" />
            <path fill="#ffd394" d="M17 29h6v5h-6z" opacity=".8" />
          </pattern>
          <pattern id="light-bank" width="18" height="16" patternUnits="userSpaceOnUse">
            <circle cx="9" cy="8" r="6" fill="#bff7ff" />
          </pattern>
          <linearGradient id="night-road" x2="0" y2="1">
            <stop stopColor="#403897" /><stop offset="1" stopColor="#131445" />
          </linearGradient>
        </defs>
        <g opacity=".75">
          {towers.map((h,i) => (
            <g key={i} transform={`translate(${i*50} ${360-h})`}>
              <rect width="49" height={h} rx="4" fill="#24268e" />
              <rect width="49" height={h} fill="url(#tower-lights)" />
              <rect width="48" height="3" fill={i%3 ? '#87a9ff' : '#ff9ad6'} rx="1.5" />
            </g>
          ))}
        </g>
        {[72,1328].map((x,i) => (
          <g key={x} transform={`translate(${x} 0) rotate(${i ? -8 : 8} 0 340)`}>
            <path d="M0 340V92" stroke="#19195c" strokeWidth="13" />
            <rect x="-49" y="43" width="98" height="54" rx="10" fill="#181e65" />
            <rect x="-45" y="48" width="90" height="48" fill="url(#light-bank)" className="circuit-lamps" />
          </g>
        ))}
        <path fill="url(#night-road)" d="M0 323Q346 385 700 360Q1054 385 1400 323V640H0Z" />
        <path className="track-edge" d="M-10 316Q284 367 570 357M1410 316Q1116 367 830 357"/>
        <path stroke="#a581ee" fill="none" strokeWidth="6" strokeDasharray="25 19" d="M-20 435Q245 369 574 380M1420 435Q1155 369 826 380"/>
        <path className="track-edge inner" d="M-70 600Q108 426 570 407M1470 600Q1292 426 830 407"/>
        <path stroke="#f53ba9" strokeWidth="10" fill="none" d="M-80 633Q109 444 570 414M1480 633Q1291 444 830 414"/>
        <g fill="#97cdff" opacity=".6">
          <path d="M0 517l50 -25 -14 15 -36 18zm94 -46 47 -17 -7 8 -59 22zM1400 517l-50 -25 14 15 36 18zm-94 -46 -47 -17 7 8 59 22z"/>
        </g>
      </svg>
    </div>
  );
}

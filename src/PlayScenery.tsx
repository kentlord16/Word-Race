import { memo, type CSSProperties } from 'react';
import { Icon } from './Icon';
import { styleOf } from './towerStyles';
import './play-scenery.css';

// One floor for each solve. An endless climb keeps its seven newest floors in view.
// This is deliberately independent of the answers, guesses and race clock.
export const PlayScenery = memo(function PlayScenery({ tower, height, styleId }: {
  tower: boolean; height: number; styleId?: string;
}) {
  if (!tower) return <div className="play-horizon night-circuit" aria-hidden="true" />;
  const colors = styleOf(styleId);
  const floors = Math.min(7, height);
  return (
    <div className="play-horizon valley" aria-hidden="true">
      <div className="distant-peak">
        <Icon name="balloon" className="sky-ride" />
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

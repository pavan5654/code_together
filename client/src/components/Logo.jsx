import { Code2 } from 'lucide-react';

export const Logo = ({ size = 'md', showTagline = false }) => {
  const iconSize = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-base' : 'text-xl';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} rounded-lg bg-[#161C2B] border border-[#2A344B] flex items-center justify-center shadow-sm`}
      >
        <Code2 className={size === 'sm' ? 'h-4 w-4 text-[#2F81F7]' : 'h-5 w-5 text-[#2F81F7]'} />
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${textSize} font-semibold tracking-tight text-[#E6EDF3]`}>
          Code<span className="text-[#3FB950]">Together</span>
        </span>
        {showTagline && (
          <span className="text-[11px] text-[#8B949E] mt-1">Real-time collaborative IDE</span>
        )}
      </div>
    </div>
  );
};


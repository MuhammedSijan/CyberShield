import React from 'react';

interface ToolHeaderProps {
  code: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const ToolHeader: React.FC<ToolHeaderProps> = ({
  code,
  title,
  subtitle,
  icon,
  rightSlot,
}) => {
  return (
    <div className="cs-hud-frame p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-start sm:items-center gap-4 min-w-0">
        <div className="h-11 w-11 rounded border border-[#343840] bg-[#1D2025] text-[#A8A0C8] flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div className="min-w-0 space-y-1 text-left">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#747982] block">
            {code}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F2F3] tracking-tight">
            {title}
          </h2>
          <p className="text-sm text-[#A3A6AD] max-w-2xl leading-relaxed">{subtitle}</p>
        </div>
      </div>

      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
};

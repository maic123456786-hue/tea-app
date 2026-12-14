import { ReactNode } from 'react';
import { PhoneStatusBar } from './PhoneStatusBar';

interface PhoneFrameProps {
  children: ReactNode;
  onHomeClick?: () => void;
  onLockPhone?: () => void;
}

export function PhoneFrame({ children, onHomeClick, onLockPhone }: PhoneFrameProps) {
  return (
    <div className="h-[100dvh] min-h-0 w-full overflow-hidden bg-[#f6faf8] font-sans">
      {/* 只呈现屏幕内部，不再模拟手机机身、黑边或物理按键 */}
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#f6faf8]">
        <PhoneStatusBar onLockPhone={onLockPhone} />

        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}
        </main>

        {/* 屏幕底部 Home Indicator */}
        <button
          type="button"
          onClick={onHomeClick}
          aria-label="返回桌面"
          className="flex w-full shrink-0 cursor-pointer items-center justify-center bg-white/70 pb-[max(4px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md"
          title="返回桌面"
        >
          <span className="h-1 w-32 rounded-full bg-slate-300 transition-colors hover:bg-emerald-500" />
        </button>
      </div>
    </div>
  );
}

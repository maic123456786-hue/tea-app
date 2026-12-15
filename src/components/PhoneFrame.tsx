import { ReactNode } from 'react';

interface PhoneFrameProps {
  children: ReactNode;
  onLockPhone?: () => void;
}

export function PhoneFrame({ children, onHomeClick, onLockPhone }: PhoneFrameProps) {
  return (
    <div className="h-[100dvh] min-h-0 w-full overflow-hidden bg-[#f6faf8] font-sans pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* 只呈现屏幕内部，不再模拟手机机身、黑边或物理按键 */}
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#f6faf8]">
        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}
        </main>

      </div>
    </div>
  );
}

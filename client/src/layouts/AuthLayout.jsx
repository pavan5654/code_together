import { Terminal, Users, ShieldCheck, Zap } from 'lucide-react';
import { Logo } from '../components/Logo';

const HIGHLIGHTS = [
  {
    icon: Users,
    title: 'Conflict-Free Collaboration',
    desc: 'CRDT-powered editing via Yjs & Monaco with live remote cursors.',
  },
  {
    icon: Terminal,
    title: 'Multi-File Cloud Workspaces',
    desc: 'Create, rename, organize, and persist project files to MongoDB.',
  },
  {
    icon: Zap,
    title: 'Integrated Chat & Presence',
    desc: 'Coordinate with teammates live without leaving your editor.',
  },
  {
    icon: ShieldCheck,
    title: 'Private & Public Rooms',
    desc: 'Token-authenticated sessions with owner-level access controls.',
  },
];

export const AuthLayout = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#E6EDF3] flex flex-col lg:flex-row">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 bg-[#0E131E] border-r border-[#1F293D]">
        <Logo showTagline />

        <div className="max-w-lg space-y-8">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#161C2B] border border-[#2A344B] text-xs font-medium text-[#79C0FF]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#3FB950]" />
              Real-time developer workspace
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-[#E6EDF3]">
              Write, debug, and ship code together in real time.
            </h1>
            <p className="text-sm text-[#8B949E] leading-relaxed">
              Launch a shared coding room in seconds. Powered by Monaco Editor, Yjs CRDTs,
              and Socket.IO for zero-conflict pair programming and technical interviews.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-4 rounded-xl bg-[#111622] border border-[#1F293D]"
                >
                  <Icon className="h-4 w-4 text-[#2F81F7] mb-2.5" />
                  <h3 className="text-xs font-semibold text-[#E6EDF3] mb-1">{item.title}</h3>
                  <p className="text-xs text-[#8B949E] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-[#6E7681]">
          CodeTogether &mdash; Built for modern engineering collaboration.
        </p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden mb-6">
            <Logo showTagline />
          </div>

          <div className="rounded-2xl bg-[#111622] border border-[#222B3E] p-7 shadow-2xl">
            <div className="mb-6">
              <h2 className="text-xl font-semibold tracking-tight text-[#E6EDF3]">{title}</h2>
              <p className="text-sm text-[#8B949E] mt-1">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};


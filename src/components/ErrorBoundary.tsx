import React from 'react';
import { RotateCcw, AlertTriangle } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kesalahan yang tidak terduga pada antarmuka.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Gemini Desk UI Error:', error);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#1E1E1E] text-[#1F2024] dark:text-[#F2F2F4] p-6">
        <div className="w-full max-w-md rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#2E2E2E] p-6 space-y-4">
          <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h1 className="text-base font-semibold">Terjadi Kendala Aplikasi</h1>
          </div>
          <p className="text-sm text-[#5E6068] dark:text-[#A8ABB2] leading-relaxed break-words">
            {this.state.message}
          </p>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#3584E4] hover:bg-[#1C71D8] dark:bg-[#62A0EA] dark:hover:bg-[#78B0F0] text-white dark:text-[#111318] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-black/10 dark:border-white/10 text-[#1F2024] dark:text-[#F2F2F4] hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      </div>
    );
  }
}

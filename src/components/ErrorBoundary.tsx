import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let displayMsg = error.message;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        displayMsg = parsed.error.includes('Missing or insufficient permissions')
          ? 'Akses data dibatasi oleh hak akses peran akun Anda.'
          : parsed.error;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: displayMsg };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E4E8] rounded-xl p-8 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#FDF0EE] text-[#9E2118] flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-semibold text-[#243B64] mb-2">
              Terjadi Kendala Aplikasi
            </h1>
            <p className="text-sm text-[#646A74] mb-6 leading-relaxed">
              {this.state.message || 'Sistem mengalami gangguan sementara saat memuat halaman.'}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#243B64] text-white text-sm font-medium rounded-lg hover:bg-[#1B2D4E] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

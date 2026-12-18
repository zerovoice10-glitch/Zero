import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let displayMsg = 'তথ্য লোড বা সংরক্ষণে একটি অনাকাঙ্ক্ষিত সমস্যা হয়েছে।';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('quota')) {
          displayMsg =
            'দৈনিক ডেটাবেস কোটা পূর্ণ হয়েছে। আগামীকাল পুনরায় চেষ্টা করুন অথবা Firebase প্ল্যান আপগ্রেড করুন।';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          displayMsg =
            'অনুমতিজনিত সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় সাইন-ইন করে চেষ্টা করুন।';
        }
      }
    } catch {
      // keep default Bengali message
    }
    return { hasError: true, message: displayMsg };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F3] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E3E7DF] rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-[#17201A]">সাময়িক সমস্যা দেখা দিয়েছে</h2>
            <p className="text-sm text-[#4F5B52] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#166534] text-white font-medium text-sm inline-flex items-center justify-center gap-2 hover:bg-[#14532D] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>পুনরায় চালু করুন</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import React, { useState, useEffect, useRef } from 'react';
import { Play, RotateCcw, Terminal, Image as ImageIcon, Loader2, AlertCircle } from 'lucide-react';

// Define types for Pyodide
declare global {
  interface Window {
    loadPyodide: (config?: { indexURL: string }) => Promise<any>;
  }
}

// The default code provided by the user
const DEFAULT_CODE = `import matplotlib.pyplot as plt
import matplotlib.patches as patches

def draw_flowchart():
    fig, ax = plt.subplots(figsize=(6, 10))
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 14)
    ax.axis('off')
    ax.set_title('Figure 3.1: Flowchart of Research Process', fontsize=14, fontweight='bold')

    # Define box properties
    box_width = 6
    box_height = 1
    x_start = 2
    y_start = 12
    y_gap = 1.8

    steps = [
        "Start / Problem Identification",
        "Literature Review",
        "Questionnaire Design",
        "Data Collection (Survey)",
        "Data Analysis",
        "Results & Discussion",
        "Conclusion & Recommendations"
    ]

    for i, step in enumerate(steps):
        y = y_start - (i * y_gap)
        
        # Draw Box
        box = patches.FancyBboxPatch((x_start, y), box_width, box_height, boxstyle="round,pad=0.1", linewidth=2, edgecolor='#333333', facecolor='#d9d9d9')
        ax.add_patch(box)
        
        # Add Text
        ax.text(x_start + box_width/2, y + box_height/2, step, ha='center', va='center', fontsize=10, fontweight='bold')
        
        # Draw Arrow (except for the last one)
        if i < len(steps) - 1:
            ax.arrow(x_start + box_width/2, y, 0, -(y_gap - box_height) + 0.1, head_width=0.3, head_length=0.2, fc='black', ec='black')

    plt.tight_layout()
    plt.show()

def draw_system_diagram():
    fig, ax = plt.subplots(figsize=(12, 6))
    ax.set_xlim(0, 20)
    ax.set_ylim(0, 10)
    ax.axis('off')
    ax.set_title('Figure 3.2: System Diagram (Data Flow)', fontsize=14, fontweight='bold')

    # Styles
    box_props = dict(boxstyle="round,pad=0.5", fc="lightblue", ec="black", lw=2)
    # FIX: Changed 'headwidth' to 'head_width'
    arrow_props = dict(facecolor='black', width=0.1, head_width=0.5)

    # Coordinates
    # Input
    ax.text(2, 5, "Input:\\nStudent", ha="center", va="center", size=12, bbox=dict(boxstyle="square,pad=0.5", fc="#ffcc99", ec="black", lw=2))
    
    # Arrow
    ax.arrow(3.5, 5, 1.5, 0, **arrow_props)
    
    # Process Container (Visual only)
    process_rect = patches.Rectangle((5.5, 2), 9, 6, linewidth=2, edgecolor='gray', facecolor='none', linestyle='--')
    ax.add_patch(process_rect)
    ax.text(6, 7.5, "Process Phase", fontsize=10, color='gray', style='italic')

    # Processes
    ax.text(8, 5, "Google Form\\n(Questionnaire)", ha="center", va="center", size=10, bbox=box_props)
    ax.arrow(9.5, 5, 1.5, 0, **arrow_props)
    
    ax.text(12.5, 5, "Excel / Python\\n(Data Processing)", ha="center", va="center", size=10, bbox=box_props)
    ax.arrow(14, 5, 1.5, 0, **arrow_props)

    # Output
    ax.text(17.5, 5, "Output:\\nFinal Report\\n& Charts", ha="center", va="center", size=12, bbox=dict(boxstyle="round,pad=0.5", fc="#99ff99", ec="black", lw=2))

    plt.tight_layout()
    plt.show()

def draw_original_charts():

    # Data for Chart 4.2: App Adoption
    app_labels = ['PiggyVest', 'OPay', 'Cowrywise', 'Kuda', 'Others']
    app_sizes = [40, 30, 15, 10, 5]
    app_colors = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd']

    # Pie Chart 2
    # Note: Using subplot(1,2,2) will put this on the right side of the figure
    plt.figure(figsize=(10, 6))
    plt.subplot(1, 2, 2)
    plt.pie(app_sizes, labels=app_labels, colors=app_colors, autopct='%1.1f%%', startangle=140)
    plt.title('Adoption of Apps')
    plt.axis('equal')

    plt.tight_layout()
    plt.show()

    # Histogram
    plt.figure(figsize=(8, 5))
    categories = ['Food', 'Data/Airtime', 'Transport', 'Savings']
    values = [45, 25, 15, 15]
    plt.bar(categories, values, color=['#ff9999', '#66b3ff', '#99ff99', '#ffcc99'])
    plt.title('Spending Patterns (Prior to Tracking)')
    plt.xlabel('Category')
    plt.ylabel('Percentage of Income (%)')
    plt.grid(axis='y', linestyle='--', alpha=0.7)
    plt.show()

if __name__ == "__main__":
    # Run all functions to generate all charts
    draw_flowchart()
    draw_system_diagram()
    draw_original_charts()`;

const App: React.FC = () => {
  const [code, setCode] = useState<string>(DEFAULT_CODE);
  const [output, setOutput] = useState<string[]>([]);
  const [plots, setPlots] = useState<string[]>([]);
  const [isPyodideReady, setIsPyodideReady] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  
  // Refs to track initialization state and pyodide instance
  const pyodideRef = useRef<any>(null);
  const isInitializingRef = useRef<boolean>(false);

  // Load Pyodide script
  useEffect(() => {
    const loadPyodideScript = async () => {
      // Prevent double initialization in React Strict Mode
      if (isInitializingRef.current || pyodideRef.current) return;
      isInitializingRef.current = true;

      try {
        if (window.loadPyodide) {
          await initializePyodide();
          return;
        }

        // Check if script is already in the DOM (from previous renders)
        let script = document.getElementById('pyodide-script') as HTMLScriptElement;
        
        if (!script) {
          script = document.createElement('script');
          script.id = 'pyodide-script';
          script.src = "https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js";
          script.async = true;
          document.body.appendChild(script);
        }

        script.onload = () => initializePyodide();
        script.onerror = () => {
           setError("Failed to load Python environment (Pyodide). Please check your internet connection.");
           isInitializingRef.current = false;
        };
      } catch (err: any) {
        setError(err.message);
        isInitializingRef.current = false;
      }
    };

    loadPyodideScript();
  }, []);

  const initializePyodide = async () => {
    try {
      if (pyodideRef.current) return; // Already initialized

      const pyodide = await window.loadPyodide();
      
      // Load micropip to install packages reliably
      await pyodide.loadPackage("micropip");
      const micropip = pyodide.pyimport("micropip");
      
      // Install matplotlib using micropip
      await micropip.install("matplotlib");
      
      pyodideRef.current = pyodide;
      setIsPyodideReady(true);
    } catch (err: any) {
      console.error("Pyodide initialization failed:", err);
      setError("Failed to initialize Python environment. " + err.message);
    }
  };

  const runCode = async () => {
    if (!pyodideRef.current) return;
    
    setIsRunning(true);
    setError(null);
    setOutput([]);
    setPlots([]);

    // We inject a custom backend to capture matplotlib plots as base64 strings
    // instead of showing them in a separate window.
    const pythonPreamble = `
import matplotlib.pyplot as plt
import io
import base64
import sys

# Reset global state
plt.close('all')
__img_data_list = []

# Capture stdout
class CatchOut:
    def __init__(self):
        self.value = ''
    def write(self, txt):
        self.value += txt
    def flush(self):
        pass

old_stdout = sys.stdout
sys.stdout = CatchOut()

# Custom show function
def show_replacement():
    buf = io.BytesIO()
    # Save as PNG
    plt.savefig(buf, format='png', bbox_inches='tight')
    buf.seek(0)
    img_str = base64.b64encode(buf.read()).decode('UTF-8')
    __img_data_list.append(img_str)
    plt.close() # Close figure to prevent accumulation

# Monkey patch plt.show
plt.show = show_replacement
`;

    const pythonPostamble = `
# Restore stdout and return results
output_text = sys.stdout.value
sys.stdout = old_stdout
(__img_data_list, output_text)
`;

    try {
      // Combine preamble, user code, and postamble
      const fullScript = `${pythonPreamble}\n${code}\n${pythonPostamble}`;
      
      const result = await pyodideRef.current.runPythonAsync(fullScript);
      
      // Result is a JS array: [img_list, output_text]
      const images = result.get(0).toJs();
      const textOutput = result.get(1);

      setPlots(images);
      if (textOutput.trim()) {
        setOutput(textOutput.split('\n'));
      }
      
    } catch (err: any) {
      setError(err.message);
      console.error(err);
    } finally {
      setIsRunning(false);
    }
  };

  const handleReset = () => {
    setCode(DEFAULT_CODE);
    setPlots([]);
    setOutput([]);
    setError(null);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-slate-100 font-sans">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700 shadow-md z-10">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-600 p-2 rounded-lg">
            <Terminal size={20} className="text-white" />
          </div>
          <h1 className="text-xl font-bold text-slate-100">Python Data Visualizer</h1>
        </div>
        
        <div className="flex items-center space-x-4">
          {!isPyodideReady ? (
            <div className="flex items-center space-x-2 text-yellow-400 bg-yellow-400/10 px-3 py-1.5 rounded-full text-sm font-medium">
              <Loader2 className="animate-spin" size={16} />
              <span>Loading Python Engine...</span>
            </div>
          ) : (
             <div className="flex items-center space-x-2 text-green-400 bg-green-400/10 px-3 py-1.5 rounded-full text-sm font-medium">
               <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
              <span>Engine Ready</span>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Editor Pane */}
        <div className="w-1/2 flex flex-col border-r border-slate-700">
          <div className="flex items-center justify-between px-4 py-2 bg-slate-800/50 border-b border-slate-700">
            <span className="text-sm font-medium text-slate-400">script.py</span>
            <div className="flex space-x-2">
               <button
                onClick={handleReset}
                className="flex items-center space-x-2 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors"
                title="Reset to original code"
              >
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>
              <button
                onClick={runCode}
                disabled={!isPyodideReady || isRunning}
                className={`flex items-center space-x-2 px-4 py-1.5 text-sm font-bold rounded shadow-lg transition-all ${
                  !isPyodideReady || isRunning
                    ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-500 text-white hover:shadow-blue-500/25'
                }`}
              >
                {isRunning ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <Play size={16} fill="currentColor" />
                )}
                <span>{isRunning ? 'Running...' : 'Run Code'}</span>
              </button>
            </div>
          </div>
          <textarea
            value={code}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCode(e.target.value)}
            className="flex-1 w-full bg-[#1e1e1e] text-blue-100 p-4 font-mono text-sm resize-none focus:outline-none focus:ring-1 focus:ring-blue-500/50 leading-relaxed"
            spellCheck="false"
            placeholder="Write your python code here..."
          />
        </div>

        {/* Output Pane */}
        <div className="w-1/2 flex flex-col bg-slate-900 overflow-y-auto">
          <div className="sticky top-0 z-10 px-4 py-2 bg-slate-800/50 border-b border-slate-700 backdrop-blur-sm">
            <span className="text-sm font-medium text-slate-400">Output</span>
          </div>

          <div className="p-6 space-y-6">
            
            {/* Initial Welcome State */}
            {!isRunning && plots.length === 0 && !error && output.length === 0 && (
              <div className="flex flex-col items-center justify-center h-64 text-slate-500 border-2 border-dashed border-slate-800 rounded-xl">
                <ImageIcon size={48} className="mb-4 opacity-50" />
                <p>Click "Run Code" to generate visualizations</p>
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm flex items-start gap-3">
                <AlertCircle className="mt-0.5 shrink-0" size={18} />
                <pre className="whitespace-pre-wrap font-mono">{error}</pre>
              </div>
            )}

            {/* Text Output (Standard Output) */}
            {output.length > 0 && (
              <div className="bg-slate-950 rounded-lg border border-slate-800 p-4 font-mono text-sm text-slate-300">
                {output.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            )}

            {/* Plots */}
            {plots.map((plotData, index) => (
              <div key={index} className="bg-white rounded-lg p-2 shadow-xl border border-slate-700">
                <div className="flex justify-between items-center px-2 py-1 mb-1 border-b border-gray-100">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Figure {index + 1}</span>
                  <a 
                    href={`data:image/png;base64,${plotData}`} 
                    download={`figure_${index + 1}.png`}
                    className="text-xs text-blue-500 hover:text-blue-700 font-medium"
                  >
                    Download PNG
                  </a>
                </div>
                <img
                  src={`data:image/png;base64,${plotData}`}
                  alt={`Generated Plot ${index + 1}`}
                  className="w-full h-auto rounded"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
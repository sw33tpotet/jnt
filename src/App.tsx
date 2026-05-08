import React, { useState, useEffect } from 'react';
import { Package, Truck, CheckCircle2, Clock, Plus, Trash2, RefreshCw, X, Box, Info } from 'lucide-react';

// --- Data Models ---
interface TrackingHistory {
  date: string;
  desc: string;
  location: string;
}

interface TrackingData {
  status: 'DELIVERED' | 'IN_TRANSIT' | 'PROCESSING' | 'NOT_FOUND';
  history: TrackingHistory[];
}

interface PackageItem {
  id: string;
  name: string;
  awb: string;
}

// --- Tracker Function ---
const fetchTrackingData = async (awb: string): Promise<TrackingData> => {
  try {
    const apiKey = 'f0a3db4eb11076e30a44a7b3e1275fd76c0ebaa3730b60d6773dfa9f8c65503c';
    const url = `https://api.binderbyte.com/v1/track?api_key=${apiKey}&courier=jnt&awb=${awb}`;
    
    const res = await fetch(url);
    const result = await res.json();

    if (result.status !== 200) {
      console.warn("API returned non-200 status:", result.message);
      return { status: 'NOT_FOUND', history: [] };
    }

    const data = result.data;
    const history = (data.history || []).map((item: any) => ({
      date: item.date,
      desc: item.desc,
      location: item.location || ''
    }));

    // Determine standard status
    let mappedStatus: 'DELIVERED' | 'IN_TRANSIT' | 'PROCESSING' | 'NOT_FOUND' = 'PROCESSING';
    const apiStatus = (data.summary?.status || '').toUpperCase();
    
    if (apiStatus.includes('DELIVERED') || apiStatus === 'DELIVERED') {
      mappedStatus = 'DELIVERED';
    } else if (history.length > 1 || apiStatus.includes('TRANSIT')) {
      mappedStatus = 'IN_TRANSIT';
    } else if (history.length > 0) {
      mappedStatus = 'PROCESSING';
    } else {
      mappedStatus = 'NOT_FOUND';
    }

    return {
      status: mappedStatus,
      history
    };
  } catch (error) {
    console.error('Error fetching tracking data:', error);
    return { status: 'NOT_FOUND', history: [] };
  }
};

// --- Components ---

export default function App() {
  const [packages, setPackages] = useState<PackageItem[]>(() => {
    const saved = localStorage.getItem('jnt-packages');
    if (saved) return JSON.parse(saved);
    return [];
  });
  
  const [trackingResults, setTrackingResults] = useState<Record<string, TrackingData | null>>({});
  const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({});
  
  const [newName, setNewName] = useState('');
  const [newAwb, setNewAwb] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Save to local storage whenever packages change
  useEffect(() => {
    localStorage.setItem('jnt-packages', JSON.stringify(packages));
  }, [packages]);

  // Fetch tracking data for all packages on mount
  useEffect(() => {
    refreshAll();
  }, [packages.length]);

  const refreshTracking = async (awb: string) => {
    setLoadingStates(prev => ({ ...prev, [awb]: true }));
    try {
      const data = await fetchTrackingData(awb);
      setTrackingResults(prev => ({ ...prev, [awb]: data }));
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStates(prev => ({ ...prev, [awb]: false }));
    }
  };

  const refreshAll = () => {
    packages.forEach(pkg => {
      // Quota saver: Do not refresh if already delivered
      const currentData = trackingResults[pkg.awb];
      if (currentData?.status === 'DELIVERED') {
        return; 
      }
      refreshTracking(pkg.awb);
    });
  };

  const addPackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAwb.trim()) return;
    
    // Auto-generate name if empty
    const finalName = newName.trim() || `Paket ${packages.length + 1}`;
    const newPkg: PackageItem = {
      id: Date.now().toString(),
      name: finalName,
      awb: newAwb.trim().toUpperCase()
    };
    
    setPackages(prev => [...prev, newPkg]);
    setNewName('');
    setNewAwb('');
    setShowAddModal(false);
  };

  const removePackage = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPackages(prev => prev.filter(p => p.id !== id));
  };

  const getStatusBadgeClasses = (status?: string) => {
    switch (status) {
      case 'DELIVERED': return 'bg-green-50 text-green-700';
      case 'IN_TRANSIT': return 'bg-blue-50 text-blue-700';
      case 'PROCESSING': return 'bg-slate-100 text-slate-600';
      case 'NOT_FOUND': return 'bg-red-50 text-red-700';
      default: return 'bg-slate-50 text-slate-500';
    }
  };

  const getProgressBg = (status?: string) => {
    switch (status) {
      case 'DELIVERED': return 'bg-green-100';
      case 'NOT_FOUND': return 'bg-red-100';
      default: return 'bg-slate-100';
    }
  }
  
  const getProgressFill = (status?: string) => {
    switch (status) {
      case 'DELIVERED': return 'bg-green-500';
      case 'IN_TRANSIT': return 'bg-blue-500';
      case 'PROCESSING': return 'bg-slate-400';
      case 'NOT_FOUND': return 'bg-red-500';
      default: return 'bg-slate-200';
    }
  }

  const getProgressWidth = (status?: string) => {
    switch (status) {
      case 'DELIVERED': return '100%';
      case 'IN_TRANSIT': return '60%';
      case 'PROCESSING': return '25%';
      case 'NOT_FOUND': return '100%';
      default: return '0%';
    }
  }

  const getStatusText = (status?: string) => {
    switch (status) {
      case 'DELIVERED': return 'Terkirim';
      case 'IN_TRANSIT': return 'Dalam Perjalanan';
      case 'PROCESSING': return 'Diproses';
      case 'NOT_FOUND': return 'Resi Tidak Valid';
      default: return 'Menunggu...';
    }
  };

  return (
    <div className="h-screen bg-slate-100 flex flex-col font-sans text-slate-900 overflow-hidden">
      {/* Header Section */}
      <header className="bg-white border-b border-slate-200 px-8 py-6 flex justify-between items-center shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
            <span className="bg-red-600 text-white px-3 py-1 rounded text-lg font-black inline-flex items-center justify-center">J&amp;T</span>
            Track-7 Dashboard
          </h1>
          <p className="text-slate-500 text-sm mt-1">Automated tracking for your active shipments</p>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-right hidden sm:block">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">Powered By</div>
            <div className="text-sm font-medium">Binderbyte API</div>
          </div>
          <button 
            onClick={refreshAll}
            className="bg-slate-900 text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-slate-800 transition-colors shadow-sm hidden sm:block"
          >
            Refresh All
          </button>
          <button 
            onClick={() => setShowAddModal(true)}
            className="bg-red-600 text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-red-700 transition-colors shadow-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Package</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 overflow-y-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 auto-rows-max h-full">
          
          {/* Summary Card (The Anchor) */}
          {packages.length > 0 && (
            <div className="bg-slate-900 text-white p-6 rounded-2xl flex flex-col justify-between shadow-lg h-full min-h-[220px]">
              <div>
                <div className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Overview</div>
                <div className="text-4xl font-light leading-none mt-2">
                  {packages.length.toString().padStart(2, '0')}<span className="text-lg opacity-50 ml-2">Packages</span>
                </div>
              </div>
              <div className="space-y-3 mt-6">
                <div className="flex justify-between text-sm border-b border-slate-700 pb-2">
                  <span className="text-slate-400">In Transit</span>
                  <span className="font-bold">{packages.filter(p => trackingResults[p.awb]?.status === 'IN_TRANSIT').length}</span>
                </div>
                <div className="flex justify-between text-sm border-b border-slate-700 pb-2">
                  <span className="text-slate-400">Processing</span>
                  <span className="font-bold text-blue-400">{packages.filter(p => trackingResults[p.awb]?.status === 'PROCESSING').length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Delivered</span>
                  <span className="font-bold text-emerald-400">{packages.filter(p => trackingResults[p.awb]?.status === 'DELIVERED').length}</span>
                </div>
              </div>
            </div>
          )}

          {packages.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-20 text-center px-4 border-2 border-slate-200 border-dashed rounded-3xl bg-slate-50/50">
              <div className="w-20 h-20 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mb-6 text-slate-400">
                <Package className="w-10 h-10" />
              </div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">No active packages</h2>
              <p className="text-slate-500 mb-6 max-w-md">Add up to 7 packages to start tracking them automatically from this dashboard.</p>
              <button 
                onClick={() => setShowAddModal(true)}
                className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl transition-colors font-semibold shadow-sm"
              >
                Track New Package
              </button>
            </div>
          ) : (
            packages.map((pkg) => {
              const isLoading = loadingStates[pkg.awb];
              const data = trackingResults[pkg.awb];
              
              return (
                <div key={pkg.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col relative group h-full min-h-[220px]">
                  <button 
                    onClick={(e) => removePackage(pkg.id, e)}
                    className="absolute top-4 right-4 p-2 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 rounded-lg backdrop-blur-sm shadow-sm border border-slate-100 z-10"
                    title="Hapus Resi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="flex justify-between items-start mb-4">
                    <div className="text-xs font-mono font-bold text-slate-400">{pkg.awb}</div>
                    <span className={`${getStatusBadgeClasses(data?.status)} text-[10px] font-bold px-2 py-0.5 rounded uppercase`}>
                      {getStatusText(data?.status)}
                    </span>
                  </div>

                  <div className="mb-4 pr-8">
                    <div className="text-lg font-bold truncate text-slate-800" title={pkg.name}>{pkg.name}</div>
                    <div className="text-xs text-slate-500 truncate mt-1">
                      {isLoading ? 'Menghubungi server...' : (data?.history?.[0] ? `${data.history[0].location}: ${data.history[0].desc}` : 'Menunggu update...')}
                    </div>
                  </div>

                  <div className={`w-full h-1 rounded-full mb-4 ${getProgressBg(data?.status)} flex-shrink-0`}>
                    <div className={`h-1 rounded-full transition-all duration-1000 ${getProgressFill(data?.status)}`} style={{width: isLoading ? '0%' : getProgressWidth(data?.status)}}></div>
                  </div>

                  <div className="flex-1 mt-2 overflow-y-auto max-h-[120px] custom-scrollbar pr-2 relative">
                    {isLoading ? (
                      <div className="flex flex-col items-center justify-center h-full text-slate-400">
                        <RefreshCw className="w-5 h-5 animate-spin mb-2" />
                      </div>
                    ) : data?.history && data.history.length > 0 ? (
                      data.history.map((hist, idx) => (
                        <div key={idx} className="relative pl-5 border-l-2 border-slate-100 pb-4 last:pb-0 last:border-transparent">
                          <div className={`absolute w-2.5 h-2.5 rounded-full border-2 border-white -left-[6px] top-1 ${idx === 0 && data?.status === 'DELIVERED' ? 'bg-green-500' : idx === 0 ? 'bg-blue-500' : 'bg-slate-300'}`} />
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{hist.date}</span>
                            <p className={`text-xs ${idx === 0 ? 'text-slate-700 font-medium' : 'text-slate-500'}`}>{hist.desc}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs font-medium text-slate-400">
                        Tidak ada riwayat.
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>

      {/* Status Bar Footer */}
      <footer className="bg-slate-50 border-t border-slate-200 px-8 py-3 flex justify-between items-center text-[11px] text-slate-500 uppercase font-bold tracking-wider shrink-0 hidden sm:flex">
        <div className="flex gap-6">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-500"></span> Server Connection Stable</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Auto-Sync Enabled</span>
        </div>
        <div>
          Tracking Service v2.4.0 &copy; 2023 Package-7 Manager
        </div>
      </footer>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 text-slate-800">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Truck className="w-5 h-5 text-red-600" />
                Track New Package
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={addPackage} className="p-6">
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 cursor-pointer" htmlFor="newAwb">Tracking Number (Resi) <span className="text-red-500">*</span></label>
                  <input
                    id="newAwb"
                    type="text"
                    required
                    value={newAwb}
                    onChange={(e) => setNewAwb(e.target.value.toUpperCase())}
                    placeholder="e.g., JX1234567890"
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 transition-all font-mono font-medium shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 cursor-pointer" htmlFor="newName">Alias / Package Name</label>
                  <input
                    id="newName"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., Mechanical Keyboard"
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 transition-all font-sans font-medium shadow-sm"
                  />
                </div>
              </div>
              
              <div className="mt-8 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-5 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newAwb.trim()}
                  className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-lg text-sm font-bold transition-colors shadow-sm"
                >
                  Add Package
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

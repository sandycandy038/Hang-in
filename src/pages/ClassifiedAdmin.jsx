import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { 
  ShieldAlert, CheckCircle, XCircle, RotateCcw,
  MessageSquare, Eye, X, Ban, VolumeX, ImageOff, AlertCircle, Filter, Clock
} from 'lucide-react';

export default function ClassifiedAdmin({ userProfile }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pending'); // 'all', 'pending', 'resolved', 'rejected'
  
  // Full Chat Context Modal State
  const [selectedChatContext, setSelectedChatContext] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);

  // Penalty Modal State
  const [penaltyModalUser, setPenaltyModalUser] = useState(null);
  const [selectedPenaltyType, setSelectedPenaltyType] = useState('chat_mute'); 
  const [penaltyDurationHours, setPenaltyDurationHours] = useState(720); // Default 1 Month (720 hrs)
  const [activeReportId, setActiveReportId] = useState(null);
  const [submittingPenalty, setSubmittingPenalty] = useState(false);
  const [penaltyAdminMessage, setPenaltyAdminMessage] = useState('');

  const handleSaveAdminMessage = async (report) => {
    const { error } = await supabase.from('classified_reports').update({ admin_message: report.admin_message || null }).eq('id', report.id);
    if (error) { alert(`تعذر حفظ ملاحظة الإدارة: ${error.message}`); return; }
    alert('تم حفظ ملاحظة الإدارة على البلاغ.');
  };

  useEffect(() => {
    if (['Admin', 'Owner'].includes(userProfile?.role)) fetchReports();
  }, [userProfile?.role]);

  // Fetch Reports
  const fetchReports = async () => {
    try {
      setLoading(true);
      
      const { data: reportsData, error: reportsError } = await supabase
        .from('classified_reports')
        .select(`
          *,
          reporter:reporter_id (id, username, avatar_url),
          reported_user:reported_user_id (id, username, avatar_url)
        `)
        .order('created_at', { ascending: false });

      if (reportsError) throw reportsError;

      const reportsWithMessages = await Promise.all(
        (reportsData || []).map(async (report) => {
          if (report.message_id) {
            const { data: msgData } = await supabase
              .from('direct_messages')
              .select('*')
              .eq('id', report.message_id)
              .maybeSingle();
            
            return { ...report, message: msgData || null };
          }
          return report;
        })
      );

      setReports(reportsWithMessages);
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoading(false);
    }
  };

  // Open Full Chat Modal
  const handleOpenFullChat = async (report) => {
    if (!report?.reporter_id || !report?.reported_user_id) {
      alert('Missing user context for this chat.');
      return;
    }
    
    setSelectedChatContext(report);
    setLoadingChat(true);

    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .select('*')
        .or(
          `and(sender_id.eq.${report.reporter_id},receiver_id.eq.${report.reported_user_id}),and(sender_id.eq.${report.reported_user_id},receiver_id.eq.${report.reporter_id})`
        )
        .order('created_at', { ascending: true });

      if (error) throw error;
      setChatMessages(data || []);
    } catch (err) {
      console.error('Error fetching full chat:', err);
    } finally {
      setLoadingChat(false);
    }
  };

  // Safe Penalty Modal Toggle
  const handleOpenPenaltyModal = async (report) => {
    if (!report) return;

    try {
      let targetUser = report.reported_user;

      if (!targetUser && report.reported_user_id) {
        const { data: userData, error } = await supabase
          .from('profiles')
          .select('id, username, avatar_url')
          .eq('id', report.reported_user_id)
          .maybeSingle();

        if (!error && userData) {
          targetUser = userData;
        }
      }

      if (!targetUser) {
        alert('Could not find user details to apply penalty.');
        return;
      }

      setActiveReportId(report.id);
      setPenaltyModalUser(targetUser);
    } catch (err) {
      console.error('Error preparing penalty modal:', err);
      alert('An error occurred while preparing penalty modal.');
    }
  };

  const handleClosePenaltyModal = () => {
    setPenaltyModalUser(null);
    setActiveReportId(null);
    setPenaltyAdminMessage('');
  };

  // Reject Report Directly
  const handleRejectReport = async (reportId) => {
    if (!window.confirm('Are you sure you want to reject this report?')) return;

    try {
      const { error } = await supabase
        .from('classified_reports')
        .update({ status: 'rejected' })
        .eq('id', reportId);

      if (error) throw error;

      alert('❌ Report has been marked as Rejected.');
      fetchReports();
    } catch (err) {
      console.error('Error rejecting report:', err);
      alert('Error rejecting report: ' + err.message);
    }
  };

  // Revert / Undo Penalty
  const handleRevertPenalty = async (report) => {
    const targetUserId = report?.reported_user?.id || report?.reported_user_id;
    if (!targetUserId) {
      alert('Reported user profile not found!');
      return;
    }

    if (!window.confirm(`Are you sure you want to revert penalty for this user?`)) return;

    try {
      const { error } = await supabase.rpc('admin_revert_penalty', { p_report_id: report.id, p_user_id: targetUserId });
      if (error) throw error;

      alert('🔄 Penalty reverted successfully and report restored to Pending!');
      fetchReports();
    } catch (err) {
      console.error('Error reverting penalty:', err);
      alert('Error reverting penalty: ' + err.message);
    }
  };

  // Apply Penalty
  const handleApplyPenalty = async (e) => {
    e.preventDefault();
    if (!penaltyModalUser || !activeReportId) return;

    try {
      setSubmittingPenalty(true);

      const { error } = await supabase.rpc('admin_apply_penalty', {
        p_report_id: activeReportId,
        p_user_id: penaltyModalUser.id,
        p_penalty_type: selectedPenaltyType,
        p_duration_hours: Number(penaltyDurationHours),
        p_admin_message: penaltyAdminMessage.trim(),
      });
      if (error) throw error;

      alert('✅ Penalty applied successfully and report moved to Resolved!');
      handleClosePenaltyModal();
      fetchReports();
    } catch (err) {
      console.error('Error applying penalty:', err);
      alert('Error applying penalty: ' + err.message);
    } finally {
      setSubmittingPenalty(false);
    }
  };

  const filteredReports = reports.filter((report) => {
    if (activeTab === 'pending') return !report.status || report.status === 'pending';
    if (activeTab === 'resolved') return report.status === 'resolved';
    if (activeTab === 'rejected') return report.status === 'rejected';
    return true;
  });

  const isMediaUrl = (text) => {
    if (typeof text !== 'string') return false;
    return (
      text.match(/^https?:\/\/.*\.(png|jpg|jpeg|gif|webp|svg)(\?.*)?$/i) ||
      text.includes('/storage/v1/object/public/')
    );
  };

  if (!['Admin', 'Owner'].includes(userProfile?.role)) return <div className="min-h-screen flex items-center justify-center bg-[#0f0f15] text-slate-300"><div className="text-center"><ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" /><h1 className="font-bold">هذه الصفحة للإدارة ومالك التطبيق فقط</h1></div></div>;

  return (
    <div className="p-6 bg-[#0f0f15] min-h-screen text-white font-sans" dir="ltr">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h1 className="text-2xl font-black flex items-center gap-2">
              <ShieldAlert className="w-7 h-7 text-amber-500" /> Moderation & Penalty Dashboard
            </h1>
            <p className="text-xs text-white/50 mt-1">Review user reports, inspect flagged media/messages, and issue penalties.</p>
          </div>
          <button 
            onClick={fetchReports}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold transition-all"
          >
            Refresh List
          </button>
        </div>

        {/* Categories / Tabs Filter */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-3">
          <Filter className="w-4 h-4 text-white/40 mr-1" />
          
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'pending'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            Pending ({reports.filter(r => !r.status || r.status === 'pending').length})
          </button>

          <button
            onClick={() => setActiveTab('resolved')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'resolved'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            Approved / Resolved ({reports.filter(r => r.status === 'resolved').length})
          </button>

          <button
            onClick={() => setActiveTab('rejected')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'rejected'
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            Rejected ({reports.filter(r => r.status === 'rejected').length})
          </button>

          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'all'
                ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/40'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            All Reports ({reports.length})
          </button>
        </div>

        {/* Reports List */}
        {loading ? (
          <p className="text-center text-sm text-white/50 py-10">Loading reports...</p>
        ) : filteredReports.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-white/10 rounded-2xl">
            <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-2 opacity-60" />
            <p className="text-sm font-bold">No reports found in this category</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredReports.map((report) => (
              <div 
                key={report.id} 
                className={`p-5 rounded-2xl border transition-all bg-[#16161e] ${
                  report.status === 'resolved' 
                    ? 'border-emerald-500/30 bg-[#121219]' 
                    : report.status === 'rejected'
                      ? 'border-rose-500/20 opacity-70 bg-[#161214]'
                      : 'border-white/10 shadow-lg'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="px-2.5 py-1 bg-rose-500/10 border border-rose-500/20 text-rose-400 font-bold rounded-lg">
                        Reported User: @{report.reported_user?.username || 'Unknown'}
                      </span>
                      <span className="text-white/40">←</span>
                      <span className="px-2.5 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold rounded-lg">
                        Reporter: @{report.reporter?.username || 'Unknown'}
                      </span>
                      <span className={`px-2 py-0.5 border text-[10px] font-bold rounded uppercase ${
                        report.status === 'resolved'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : report.status === 'rejected'
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                            : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                      }`}>
                        Status: {report.status || 'pending'}
                      </span>
                    </div>

                    <div className="bg-black/30 p-3 rounded-xl border border-white/5">
                      <p className="text-xs text-amber-300 font-semibold">Report Reason:</p>
                      <p className="text-xs text-white/90 mt-0.5">{report.reason || 'No specific reason provided.'}</p>
                    </div>
                    <div className="bg-black/20 p-3 rounded-xl border border-white/5 space-y-2">
                      <label className="text-xs text-indigo-300 font-semibold">Admin message (private)</label>
                      <textarea value={report.admin_message || ''} onChange={(event) => setReports((items) => items.map((item) => item.id === report.id ? { ...item, admin_message: event.target.value } : item))} placeholder="Add a private moderation note for this report..." rows={2} className="w-full bg-black/30 border border-white/10 rounded-lg p-2 text-xs text-white" />
                      <button onClick={() => handleSaveAdminMessage(report)} className="px-3 py-1.5 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-500/30 rounded-lg text-xs font-bold">Save admin message</button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenFullChat(report)}
                      className="px-3 py-2 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                    >
                      <Eye className="w-4 h-4" /> View Full Chat
                    </button>

                    {report.status === 'resolved' ? (
                      <button
                        onClick={() => handleRevertPenalty(report)}
                        className="px-4 py-2 bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" /> Revert Penalty
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenPenaltyModal(report)}
                        className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                      >
                        <ShieldAlert className="w-4 h-4" /> Process / Issue Penalty
                      </button>
                    )}

                    {report.status !== 'rejected' && report.status !== 'resolved' && (
                      <button
                        onClick={() => handleRejectReport(report.id)}
                        className="px-3 py-2 bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-white/70 hover:text-rose-400 rounded-xl text-xs font-bold flex items-center gap-1 transition-all"
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/5">
                  <p className="text-[11px] text-amber-400/80 font-bold uppercase mb-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Flagged Message / Content Preview:
                  </p>
                  
                  {report.message ? (
                    <div className="bg-black/50 p-3 rounded-xl border border-white/10 max-w-lg">
                      {isMediaUrl(report.message.text) ? (
                        <div className="space-y-1">
                          <span className="text-[10px] text-indigo-400 font-bold">📷 Attached Image:</span>
                          <a href={report.message.text} target="_blank" rel="noreferrer">
                            <img 
                              src={report.message.text} 
                              alt="Flagged media" 
                              className="max-h-48 rounded-lg object-contain border border-white/10 hover:opacity-90"
                            />
                          </a>
                        </div>
                      ) : (
                        <p className="text-xs text-white italic">"{report.message.text}"</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-white/40 bg-black/20 p-2 rounded-lg inline-block">
                      ⚠️ Flagged message content not found or deleted.
                    </p>
                  )}
                </div>

              </div>
            ))}
          </div>
        )}
      </div>

      {/* 1️⃣ Full Chat Modal */}
      {selectedChatContext && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#16161e] border border-white/10 rounded-3xl w-full max-w-2xl h-[80vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#1f1f2e]">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-sm">
                  Chat History: @{selectedChatContext.reporter?.username || 'Reporter'} & @{selectedChatContext.reported_user?.username || 'Reported'}
                </h3>
              </div>
              <button 
                onClick={() => setSelectedChatContext(null)}
                className="p-1 rounded-full bg-white/10 hover:bg-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#0f0f15]">
              {loadingChat ? (
                <p className="text-center text-xs opacity-50 py-8">Loading conversation...</p>
              ) : chatMessages.length === 0 ? (
                <p className="text-center text-xs opacity-50 py-8">No message logs available.</p>
              ) : (
                chatMessages.map((msg) => {
                  const isReportedUser = msg.sender_id === selectedChatContext.reported_user_id;
                  const isTheFlaggedMessage = selectedChatContext.message_id === msg.id;

                  return (
                    <div 
                      key={msg.id} 
                      className={`flex flex-col ${isReportedUser ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-white/40 mb-0.5">
                        {isReportedUser ? `@${selectedChatContext.reported_user?.username || 'Reported'} (Reported)` : `@${selectedChatContext.reporter?.username || 'Reporter'}`}
                      </span>
                      <div className={`p-3 rounded-2xl max-w-xs sm:max-w-md text-xs border ${
                        isTheFlaggedMessage 
                          ? 'bg-rose-950/90 border-rose-500 shadow-lg text-rose-100 ring-2 ring-rose-500/50' 
                          : isReportedUser 
                            ? 'bg-indigo-600/30 border-indigo-500/30' 
                            : 'bg-white/5 border-white/10'
                      }`}>
                        {isMediaUrl(msg.text) ? (
                          <img src={msg.text} alt="Chat media" className="max-h-40 rounded-lg object-cover" />
                        ) : (
                          <p>{msg.text}</p>
                        )}
                        {isTheFlaggedMessage && (
                          <span className="block text-[9px] font-black text-rose-400 mt-1">⚠️ THIS IS THE FLAGGED MESSAGE</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2️⃣ Penalty Selector Modal */}
      {penaltyModalUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#16161e] border border-white/10 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-5 text-white">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-extrabold text-base flex items-center gap-2 text-rose-400">
                <Ban className="w-5 h-5" /> Select Penalty for @{penaltyModalUser?.username || 'User'}
              </h3>
              <button onClick={handleClosePenaltyModal} className="opacity-60 hover:opacity-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyPenalty} className="space-y-4">
              
              <div className="space-y-2">
                <label className="text-xs font-bold text-white/70">Penalty Type:</label>
                <div className="grid grid-cols-1 gap-2">
                  
                  <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition-all ${
                    selectedPenaltyType === 'chat_mute' ? 'bg-indigo-600/20 border-indigo-500' : 'bg-black/30 border-white/10'
                  }`}>
                    <input 
                      type="radio" 
                      name="penalty" 
                      value="chat_mute"
                      checked={selectedPenaltyType === 'chat_mute'}
                      onChange={(e) => setSelectedPenaltyType(e.target.value)}
                    />
                    <VolumeX className="w-5 h-5 text-indigo-400" />
                    <div>
                      <p className="text-xs font-bold">Chat Mute</p>
                      <p className="text-[10px] text-white/50">Restrict sending text messages.</p>
                    </div>
                  </label>

                  <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition-all ${
                    selectedPenaltyType === 'media_mute' ? 'bg-indigo-600/20 border-indigo-500' : 'bg-black/30 border-white/10'
                  }`}>
                    <input 
                      type="radio" 
                      name="penalty" 
                      value="media_mute"
                      checked={selectedPenaltyType === 'media_mute'}
                      onChange={(e) => setSelectedPenaltyType(e.target.value)}
                    />
                    <ImageOff className="w-5 h-5 text-amber-400" />
                    <div>
                      <p className="text-xs font-bold">Media Mute</p>
                      <p className="text-[10px] text-white/50">Restrict sending photos or uploads.</p>
                    </div>
                  </label>

                  <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition-all ${
                    selectedPenaltyType === 'temp_ban' ? 'bg-indigo-600/20 border-indigo-500' : 'bg-black/30 border-white/10'
                  }`}>
                    <input 
                      type="radio" 
                      name="penalty" 
                      value="temp_ban"
                      checked={selectedPenaltyType === 'temp_ban'}
                      onChange={(e) => setSelectedPenaltyType(e.target.value)}
                    />
                    <Clock className="w-5 h-5 text-rose-400" />
                    <div>
                      <p className="text-xs font-bold">Temporary Ban</p>
                      <p className="text-[10px] text-white/50">Block platform access temporarily.</p>
                    </div>
                  </label>

                  <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition-all ${
                    selectedPenaltyType === 'perm_ban' ? 'bg-rose-950/40 border-rose-500' : 'bg-black/30 border-white/10'
                  }`}>
                    <input 
                      type="radio" 
                      name="penalty" 
                      value="perm_ban"
                      checked={selectedPenaltyType === 'perm_ban'}
                      onChange={(e) => setSelectedPenaltyType(e.target.value)}
                    />
                    <Ban className="w-5 h-5 text-rose-500" />
                    <div>
                      <p className="text-xs font-bold text-rose-400">Permanent Ban</p>
                      <p className="text-[10px] text-white/50">Permanently disable account access.</p>
                    </div>
                  </label>

                </div>
              </div>

              {selectedPenaltyType !== 'perm_ban' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-white/70">Penalty Duration:</label>
                  <select 
                    value={penaltyDurationHours}
                    onChange={(e) => setPenaltyDurationHours(e.target.value)}
                    className="w-full bg-[#0f0f15] border border-white/10 rounded-xl p-2.5 text-xs text-white focus:outline-none"
                  >
                    <option value="24">1 Day</option>
                    <option value="168">1 Week</option>
                    <option value="720">1 Month</option>
                    <option value="1440">2 Months</option>
                    <option value="2160">3 Months</option>
                    <option value="4320">6 Months</option>
                    <option value="8760">1 Year</option>
                    <option value="17520">2 Years</option>
                  </select>
                </div>
              )}

              <label className="block space-y-1.5"><span className="text-xs font-bold text-white/70">Message shown to the affected user</span><textarea value={penaltyAdminMessage} onChange={(e) => setPenaltyAdminMessage(e.target.value)} maxLength={500} rows={3} placeholder="Explain this moderation action to the user…" className="w-full resize-y rounded-xl border border-white/10 bg-[#0f0f15] p-3 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-rose-400/50" /></label>

              <button
                type="submit"
                disabled={submittingPenalty}
                className="w-full py-3 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg mt-2 cursor-pointer"
              >
                {submittingPenalty ? 'Applying Penalty...' : 'Confirm & Issue Penalty'}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

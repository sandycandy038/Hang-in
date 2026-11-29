import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import { playSound } from '../lib/soundEffects';
import { uploadToTelegram } from '../lib/telegramMedia';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, Sparkles, X, Upload } from 'lucide-react';

export default function CreateHangModal({ isOpen, onClose, onHangCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  if (!isOpen) return null;

  // اختيار ملف من الجهاز ومعاينته
  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.size > 5 * 1024 * 1024) {
        setErrorMsg('حجم الملف كبير جداً. الحد الأقصى 5 ميجابايت.');
        return;
      }
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
      setErrorMsg('');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      // 1. التحقق من تسجيل دخول المستخدم
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('يجب عليك تسجيل الدخول أولاً لإنشاء هانج.');
      }

      let uploadedIconUrl = null;

      // 2. رفع صورة الهانج إلى Supabase Storage (إذا تم اختيار ملف)
      if (file) {
        uploadedIconUrl = await uploadToTelegram(file, { name: `server-icon_${file.name}` });
      }

      // 3. إنشاء كود دعوة عشوائي
      const inviteCode = 'hng_' + Math.random().toString(36).substring(2, 8);

      // 4. إضافة الـ Hang الجديد إلى قاعدة البيانات بالأعمدة الصحيحة
      const { data: hang, error: hangError } = await supabase
        .from('hangs')
        .insert([
          {
            name: name.trim(),
            description: description.trim(),
            owner_id: session.user.id,
            icon_url: uploadedIconUrl, // 👈 حفظ الرابط في العمود المخصص للروابط
            icon: '🦝',               // 👈 قيمة افتراضية للرمز/الإيموجي
            invite_code: inviteCode,
          },
        ])
        .select()
        .single();

      if (hangError) throw hangError;

      // 5. إضافة المنشئ كعضو تلقائي في الـ Hang بصفة Owner
      const { error: memberError } = await supabase
        .from('hang_members')
        .insert([
          {
            hang_id: hang.id,
            user_id: session.user.id,
            role: 'Owner'
          },
        ]);

      if (memberError) console.error("Member Error:", memberError);
      playSound('done');

      // إعادة تعيين النموذج وإغلاقه
      setName('');
      setDescription('');
      setFile(null);
      setPreviewUrl(null);
      
      if (onHangCreated) onHangCreated();
      onClose();

      // التوجيه إلى صفحة الـ Hang الجديدة
      navigate(`/hang/${hang.id}`);
    } catch (err) {
      setErrorMsg(err.message || 'فشل إنشاء الهانج.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#16161e] border border-[#262633] rounded-3xl p-6 w-full max-w-md shadow-2xl relative">
        {/* زر الإغلاق */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* العنوان والوصف */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mb-3">
            <PlusCircle className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-black text-white">إنشاء هانج جديد</h3>
          <p className="text-xs text-slate-400 mt-1">
            أنشئ مساحة تجمع مجتمعك وأصدقائك.
          </p>
        </div>

        {/* رسالة الخطأ إن وجدت */}
        {errorMsg && (
          <div className="mb-4 p-3 bg-red-950/60 border border-red-800 rounded-xl text-red-400 text-xs text-center font-bold">
            {errorMsg}
          </div>
        )}

        {/* النموذج */}
        <form onSubmit={handleCreate} className="space-y-4">
          
          {/* رفع صورة الهانج */}
          <div className="flex flex-col items-center justify-center gap-2">
            <label className="text-xs font-bold text-slate-400 uppercase">صورة السيرفر (اختياري)</label>
            <div className="relative group cursor-pointer">
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleFileChange} 
                className="hidden" 
                id="hang-icon-upload"
              />
              <label 
                htmlFor="hang-icon-upload"
                className="w-20 h-20 rounded-2xl bg-[#0d0d12] border-2 border-dashed border-[#262633] hover:border-indigo-500 flex flex-col items-center justify-center text-slate-400 hover:text-white transition-all overflow-hidden cursor-pointer"
              >
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <>
                    <Upload className="w-6 h-6 mb-1 text-slate-500" />
                    <span className="text-[10px] font-bold">رفع صورة</span>
                  </>
                )}
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">
              اسم الهانج
            </label>
            <input
              type="text"
              required
              placeholder="مثال: مجتمع الجيمرز، شلة أصحابنا..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 bg-[#0d0d12] border border-[#262633] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">
              الوصف (اختياري)
            </label>
            <textarea
              rows="2"
              placeholder="عن ماذا يتحدث هذا الهانج؟"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-3 bg-[#0d0d12] border border-[#262633] rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-indigo-600 text-white font-extrabold text-sm hover:bg-indigo-500 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'جاري الإنشاء والرفع...' : 'إنشاء الهانج'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

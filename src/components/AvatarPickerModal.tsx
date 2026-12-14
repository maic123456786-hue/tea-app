import { useState, useRef } from 'react';
import { Camera, Upload, X, Check, Sparkles } from 'lucide-react';
import { PRESET_AVATARS } from '../constants/assets';

async function normalizeImageBlob(file: File): Promise<Blob> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let detectedType = '';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) detectedType = 'image/webp';
  else if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) detectedType = 'image/jpeg';
  else if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) detectedType = 'image/png';
  else if (bytes.length >= 6 && String.fromCharCode(...bytes.slice(0, 3)) === 'GIF') detectedType = 'image/gif';
  else if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp' &&
      ['avif', 'avis'].includes(String.fromCharCode(...bytes.slice(8, 12)))) detectedType = 'image/avif';
  return detectedType && detectedType !== file.type
    ? new Blob([buffer], { type: detectedType })
    : file;
}

interface AvatarPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  target: 'tea' | 'user';
  currentAvatarUrl: string;
  onSelectAvatar: (url: string) => void;
}

export function AvatarPickerModal({
  isOpen,
  onClose,
  target,
  currentAvatarUrl,
  onSelectAvatar,
}: AvatarPickerModalProps) {
  const [selectedUrl, setSelectedUrl] = useState(currentAvatarUrl);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const title = target === 'tea' ? '更换 tea 的头像' : '更换我的头像';
  const subtitle =
    target === 'tea'
      ? '为你的 AI 茶伴挑选一张心仪的萌萌新照片'
      : '设置你在 tea 的家里的专属形象';

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    if (file.type && !file.type.startsWith('image/')) {
      setUploadError('请选择图片文件。');
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      setUploadError('原图超过 30MB，手机可能无法处理，请先压缩后再试。');
      return;
    }

    setIsProcessingImage(true);
    let bitmap: ImageBitmap | null = null;
    let objectUrl: string | null = null;
    try {
      const normalizedFile = await normalizeImageBlob(file);
      let source: CanvasImageSource;
      let width = 0;
      let height = 0;

      if (typeof createImageBitmap === 'function') {
        try {
          bitmap = await createImageBitmap(normalizedFile);
          source = bitmap;
          width = bitmap.width;
          height = bitmap.height;
        } catch {
          // Some gallery images need the HTML image decoder fallback.
          bitmap = null;
        }
      }

      if (!width || !height) {
        objectUrl = URL.createObjectURL(normalizedFile);
        const image = new Image();
        image.src = objectUrl;
        if (typeof image.decode === 'function') {
          await image.decode();
        } else {
          await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(new Error('图片解码失败'));
          });
        }
        source = image;
        width = image.naturalWidth;
        height = image.naturalHeight;
      }

      if (!width || !height) throw new Error('图片尺寸无效');
      const maxSide = 512;
      const scale = Math.min(1, maxSide / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('无法处理图片');
      context.drawImage(source!, 0, 0, canvas.width, canvas.height);

      let compressed = canvas.toDataURL('image/webp', 0.82);
      if (!compressed.startsWith('data:image/webp')) {
        compressed = canvas.toDataURL('image/jpeg', 0.82);
      }
      if (compressed.length > 1_500_000) {
        compressed = canvas.toDataURL('image/jpeg', 0.68);
      }
      if (compressed.length > 1_500_000) {
        throw new Error('压缩后的图片仍然过大，请换一张图片试试。');
      }
      setSelectedUrl(compressed);
    } catch {
      setUploadError('这张图片暂时无法读取或处理。可以试试在相册中重新导出为 JPG/PNG，或换一张图片。');
    } finally {
      bitmap?.close();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setIsProcessingImage(false);
    }
  };

  const handleApplyCustomUrl = () => {
    if (customUrlInput.trim()) {
      setSelectedUrl(customUrlInput.trim());
      setCustomUrlInput('');
    }
  };

  const handleSave = () => {
    onSelectAvatar(selectedUrl);
    onClose();
  };

  return (
    <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white/95 backdrop-blur-xl border border-white/60 w-full sm:max-w-[340px] rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 flex flex-col max-h-[90%] overflow-hidden">
        {/* 标题栏 */}
        <div className="flex items-center justify-between pb-3 border-b border-emerald-100/70">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-emerald-600" />
              {title}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {/* 当前预览 */}
          <div className="flex flex-col items-center justify-center p-3 bg-emerald-50/60 rounded-2xl border border-emerald-100">
            <div className="relative">
              <div className="w-20 h-20 rounded-full overflow-hidden border-3 border-white shadow-md bg-white">
                <img
                  src={selectedUrl}
                  alt="Avatar preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="absolute bottom-0 right-0 bg-emerald-500 text-white p-1 rounded-full shadow-xs">
                <Sparkles className="w-3 h-3" />
              </span>
            </div>
            <span className="text-[11px] font-medium text-emerald-800 mt-2">
              当前选中预览
            </span>
          </div>

          {/* 上传本地相册图片 */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white text-xs font-semibold rounded-2xl shadow-sm shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {isProcessingImage ? '正在压缩图片…' : '从手机相册上传新照片'}
            </button>
            {uploadError && <p className="mt-2 text-[11px] leading-relaxed text-rose-500">{uploadError}</p>}
            <p className="mt-1.5 text-[10px] text-slate-400">会自动缩放到最长边 512px 并压缩，无需手动裁剪或调整尺寸。</p>
          </div>

          {/* 预设精选头像相册 */}
          <div>
            <span className="text-xs font-bold text-slate-500 mb-2 block">
              精选相册推荐
            </span>
            <div className="grid grid-cols-4 gap-2">
              {PRESET_AVATARS.map((preset) => {
                const isSelected = selectedUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedUrl(preset.url)}
                    className={`relative rounded-2xl overflow-hidden aspect-square border-2 transition-all p-0.5 cursor-pointer ${
                      isSelected
                        ? 'border-emerald-500 ring-2 ring-emerald-200 scale-102 shadow-xs'
                        : 'border-transparent hover:border-emerald-200 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover rounded-xl"
                    />
                    {isSelected && (
                      <span className="absolute top-1 right-1 bg-emerald-500 text-white rounded-full p-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 或者输入在线网络图片链接 */}
          <div className="pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-400 block mb-1">
              或输入网络图片链接：
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                placeholder="https://..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={handleApplyCustomUrl}
                disabled={!customUrlInput.trim()}
                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 disabled:opacity-40 text-slate-700 text-xs font-medium rounded-xl transition-colors cursor-pointer"
              >
                应用
              </button>
            </div>
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="flex items-center gap-2 pt-3 border-t border-emerald-100/70">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-xl text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer"
          >
            确定更换
          </button>
        </div>
      </div>
    </div>
  );
}

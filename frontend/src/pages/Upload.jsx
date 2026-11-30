import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import toast from 'react-hot-toast'
import LoadingSpinner from '../components/LoadingSpinner'
import {
    UploadCloud,
    Image as ImageIcon,
    Trash2,
    ShieldCheck,
    Cpu,
    Eye,
    Zap,
    Info,
    Sparkles,
    CheckCircle2,
    HelpCircle
} from 'lucide-react'

const POPULAR_PRESETS = [
    { label: 'iPhone 15 Pro Max', brand: 'Apple', type: 'Smartphones', price: 159900 },
    { label: 'iPhone 13', brand: 'Apple', type: 'Smartphones', price: 79900 },
    { label: 'iPhone 6 (Touch ID)', brand: 'Apple', type: 'Smartphones', price: 53500 },
    { label: 'Galaxy S24 Ultra', brand: 'Samsung', type: 'Smartphones', price: 129999 },
    { label: 'Galaxy S5', brand: 'Samsung', type: 'Smartphones', price: 51500 },
    { label: 'MacBook Pro M2', brand: 'Apple', type: 'Laptops', price: 129900 },
]

export default function Upload() {
    const [files, setFiles] = useState([])
    const [previews, setPreviews] = useState([])
    const [deviceType, setDeviceType] = useState('Smartphones')
    const [brand, setBrand] = useState('Apple')
    const [model, setModel] = useState('iPhone 13')
    const [basePrice, setBasePrice] = useState('79900')
    const [cosmeticNotes, setCosmeticNotes] = useState('')
    const [uploading, setUploading] = useState(false)
    const [analyzing, setAnalyzing] = useState(false)
    const [dragOver, setDragOver] = useState(false)
    const fileRef = useRef()
    const navigate = useNavigate()

    const handleSelectPreset = (preset) => {
        setBrand(preset.brand)
        setModel(preset.label)
        setDeviceType(preset.type)
        setBasePrice(preset.price.toString())
    }

    const handleFileChange = (e) => {
        const selected = Array.from(e.target.files)
        if (selected.length + files.length > 5) {
            toast.error('Maximum 5 images allowed')
            return
        }
        const newFiles = [...files, ...selected].slice(0, 5)
        setFiles(newFiles)
        setPreviews(newFiles.map((f) => URL.createObjectURL(f)))
    }

    const handleDrop = (e) => {
        e.preventDefault()
        setDragOver(false)
        const dropped = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
        if (dropped.length + files.length > 5) {
            toast.error('Maximum 5 images allowed')
            return
        }
        const newFiles = [...files, ...dropped].slice(0, 5)
        setFiles(newFiles)
        setPreviews(newFiles.map((f) => URL.createObjectURL(f)))
    }

    const removeFile = (index) => {
        const newFiles = files.filter((_, i) => i !== index)
        setFiles(newFiles)
        setPreviews(newFiles.map((f) => URL.createObjectURL(f)))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (files.length === 0) {
            return toast.error('Please upload at least one device inspection image')
        }

        try {
            setUploading(true)
            const formData = new FormData()
            files.forEach((f) => formData.append('files', f))
            const uploadRes = await api.post('/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            })
            setUploading(false)

            setAnalyzing(true)
            const parsedBasePrice = basePrice ? parseFloat(basePrice) : 79900
            const analyzeRes = await api.post('/analyze', {
                image_urls: uploadRes.data.image_urls,
                base_price: parsedBasePrice,
                brand: brand || undefined,
                model: model || undefined,
                device_type: deviceType,
                cosmetic_notes: cosmeticNotes || undefined,
            })

            toast.success('Inspection complete! Actuarial valuation generated.')
            navigate(`/report/${analyzeRes.data.id}`)
        } catch (err) {
            console.error(err)
            const msg = err.response?.data?.detail || 'Analysis pipeline failed. Check server connectivity.'
            toast.error(msg)
        } finally {
            setUploading(false)
            setAnalyzing(false)
        }
    }

    return (
        <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto cyber-grid">
            {/* Header */}
            <div className="mb-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-mono mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Multi-Modal Inspection Console</span>
                </div>
                <h1 className="font-heading text-3xl sm:text-4xl font-bold text-white tracking-tight">
                    Submit Device for Actuarial Diagnostic
                </h1>
                <p className="text-slate-400 text-sm mt-1">
                    Upload multi-angle device photos. Include a screenshot of <strong>Settings &rarr; About Phone</strong> for automated exact spec & age detection.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left: Dropzone and Image Previews */}
                <div className="lg:col-span-7 flex flex-col gap-6">
                    {/* Dropzone Card */}
                    <div
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={handleDrop}
                        onClick={() => fileRef.current?.click()}
                        className={`relative rounded-2xl border-2 border-dashed p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 backdrop-blur-xl ${
                            dragOver
                                ? 'border-cyan-400 bg-cyan-950/30 shadow-lg shadow-cyan-500/20'
                                : 'border-white/10 hover:border-cyan-500/40 bg-slate-900/60 hover:bg-slate-900/80'
                        }`}
                    >
                        <input
                            ref={fileRef}
                            type="file"
                            multiple
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                        />

                        <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                            <UploadCloud className="w-8 h-8 text-cyan-400" />
                        </div>

                        <h3 className="font-heading text-base font-bold text-white mb-1">
                            Drag & drop device photos, or <span className="text-cyan-400">browse files</span>
                        </h3>
                        <p className="text-xs text-slate-400 max-w-sm mb-3">
                            Supported: JPG, PNG, WEBP. Maximum 5 multi-angle images (Front, Back, Corners, About Phone).
                        </p>

                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/80 border border-white/5 text-[11px] font-mono text-cyan-300">
                            <Info className="w-3.5 h-3.5 text-cyan-400" />
                            Tip: Include Settings &rarr; About screen for 100% accurate spec identification
                        </div>
                    </div>

                    {/* Previews Grid */}
                    {previews.length > 0 && (
                        <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
                                    Loaded Frames ({previews.length}/5)
                                </span>
                                <span className="text-[11px] font-mono text-cyan-400">Ready for YOLOv8 & FFT</span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {previews.map((src, i) => (
                                    <div
                                        key={i}
                                        className="relative aspect-square rounded-xl overflow-hidden border border-white/10 bg-black group"
                                    >
                                        <img src={src} alt={`Preview ${i}`} className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-2">
                                            <span className="text-[10px] font-mono text-slate-300">Frame #{i + 1}</span>
                                            <button
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); removeFile(i) }}
                                                className="p-1.5 rounded-lg bg-rose-500/80 text-white hover:bg-rose-600 transition-colors"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Pre-flight Security Verification Matrix */}
                    <div className="p-4 rounded-2xl bg-slate-900/40 border border-white/5 backdrop-blur-xl">
                        <span className="text-xs font-mono uppercase tracking-wider text-slate-400 block mb-3">
                            Verification Safeguards Active
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-cyan-500/20 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                                <div className="text-[11px]">
                                    <div className="font-semibold text-slate-200">Domain Gate</div>
                                    <div className="text-slate-500 text-[10px]">Zero-shot CLIP filter</div>
                                </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-violet-500/20 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-violet-400 flex-shrink-0" />
                                <div className="text-[11px]">
                                    <div className="font-semibold text-slate-200">Anti-Moiré FFT</div>
                                    <div className="text-slate-500 text-[10px]">Blocks screen photos</div>
                                </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-emerald-500/20 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                                <div className="text-[11px]">
                                    <div className="font-semibold text-slate-200">Actuarial Math</div>
                                    <div className="text-slate-500 text-[10px]">Price bounded by mint</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right: Spec & Valuation Context Form */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                    <div className="p-6 rounded-2xl bg-slate-900/70 border border-white/10 backdrop-blur-xl flex flex-col gap-4">
                        <div className="flex items-center justify-between pb-3 border-b border-white/5">
                            <h3 className="font-heading text-lg font-bold text-white flex items-center gap-2">
                                <Cpu className="w-5 h-5 text-cyan-400" />
                                Hardware Metadata
                            </h3>
                            <span className="text-[11px] font-mono text-cyan-400/80">Auto-ID Fallback</span>
                        </div>

                        {/* Quick Presets */}
                        <div>
                            <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block mb-2">
                                Quick Hardware Presets
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {POPULAR_PRESETS.map((p, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => handleSelectPreset(p)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                                            model === p.label
                                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                                                : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                        }`}
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Category & Brand */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-semibold text-slate-300 block mb-1.5">Device Type</label>
                                <select
                                    value={deviceType}
                                    onChange={(e) => setDeviceType(e.target.value)}
                                    className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
                                >
                                    <option value="Smartphones">Smartphones</option>
                                    <option value="Laptops">Laptops</option>
                                    <option value="Tablets">Tablets</option>
                                    <option value="Smartwatches">Smartwatches</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-300 block mb-1.5">Brand</label>
                                <input
                                    type="text"
                                    value={brand}
                                    onChange={(e) => setBrand(e.target.value)}
                                    placeholder="e.g. Apple, Samsung"
                                    className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
                                />
                            </div>
                        </div>

                        {/* Model & MSRP */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-semibold text-slate-300 block mb-1.5">Model Name</label>
                                <input
                                    type="text"
                                    value={model}
                                    onChange={(e) => setModel(e.target.value)}
                                    placeholder="e.g. iPhone 13"
                                    className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-300 block mb-1.5">Original MSRP (₹)</label>
                                <input
                                    type="number"
                                    value={basePrice}
                                    onChange={(e) => setBasePrice(e.target.value)}
                                    placeholder="79900"
                                    className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
                                />
                            </div>
                        </div>

                        {/* Notes */}
                        <div>
                            <label className="text-xs font-semibold text-slate-300 block mb-1.5">Auditor Notes / Cosmetic Observations</label>
                            <textarea
                                value={cosmeticNotes}
                                onChange={(e) => setCosmeticNotes(e.target.value)}
                                rows={2}
                                placeholder="e.g. Hairline scratch on lower chassis, camera lens intact"
                                className="w-full bg-slate-950/80 border border-white/10 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-cyan-500 resize-none"
                            />
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={uploading || analyzing || files.length === 0}
                            className="btn-cyber-primary w-full py-3.5 mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {uploading ? (
                                <div className="flex items-center gap-2">
                                    <LoadingSpinner size="sm" />
                                    <span>Uploading Multi-Angle Frames...</span>
                                </div>
                            ) : analyzing ? (
                                <div className="flex items-center gap-2">
                                    <LoadingSpinner size="sm" />
                                    <span>Executing YOLOv8 & Actuarial Valuation...</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <Zap className="w-4 h-4" />
                                    <span>Run Inspection & Generate Valuation</span>
                                </div>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    )
}

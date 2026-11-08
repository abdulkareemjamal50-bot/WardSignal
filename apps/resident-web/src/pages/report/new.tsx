import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../../components/Layout';
import { Button, Input, Card, Badge } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';

export default function NewReportWizard() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const [step, setStep] = useState<number>(1);
  const [categories, setCategories] = useState<any[]>([]);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(true);

  // Form State
  const [categoryId, setCategoryId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [severity, setSeverity] = useState<string>('MEDIUM');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [images, setImages] = useState<string[]>([]);
  const [publicArea, setPublicArea] = useState<string>('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [createdReport, setCreatedReport] = useState<any | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/signin?redirect=/report/new');
      return;
    }

    api.meta.getCategories()
      .then((data) => {
        setCategories(data.categories || []);
        if (router.query.category) {
          setCategoryId(router.query.category as string);
        }
      })
      .catch((err) => console.error('Failed to load categories', err))
      .finally(() => setLoadingCategories(false));
  }, [user, isLoading, router]);

  const handleAddImage = () => {
    if (imageUrl.trim()) {
      setImages([...images, imageUrl.trim()]);
      setImageUrl('');
    }
  };

  const handleDeviceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      if (file.size > 8 * 1024 * 1024) {
        alert(`File ${file.name} is too large (max 8MB).`);
        return;
      }
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const base64Url = uploadEvent.target?.result as string;
        if (base64Url) {
          setImages((prev) => [...prev, base64Url]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleRemoveImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  const handleGetLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLatitude(pos.coords.latitude.toFixed(5));
          setLongitude(pos.coords.longitude.toFixed(5));
          if (!publicArea) {
            setPublicArea(`LGA Ward 04 (GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
          }
        },
        () => {
          alert('Could not retrieve GPS lock. Please type the street or landmark name manually.');
        }
      );
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!title.trim() || !description.trim() || !categoryId) {
      setError('Please fill in all required fields (Category, Title, and Description).');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        title: title.trim(),
        description: description.trim(),
        severity,
        categoryId,
        publicArea: publicArea.trim() || 'Ward 04 Central',
        images
      };

      if (latitude && longitude) {
        payload.latitude = parseFloat(latitude);
        payload.longitude = parseFloat(longitude);
      }

      const res = await api.reports.create(payload);
      setCreatedReport(res.report);
      setStep(6); // Success Step
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Failed to submit report. Please check details.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCategoryObj = categories.find((c) => c.id === categoryId);

  const steps = [
    { num: 1, label: 'Category' },
    { num: 2, label: 'Details' },
    { num: 3, label: 'Photos' },
    { num: 4, label: 'Location' },
    { num: 5, label: 'Review' }
  ];

  if (isLoading || !user) {
    return (
      <Layout title="Report an Issue — WardSignal">
        <div className="py-24 text-center text-xs text-slate-500 font-medium">Verifying citizen credentials...</div>
      </Layout>
    );
  }

  return (
    <Layout title="Report an Infrastructure Issue — WardSignal">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        {/* Step Progress Bar (hidden on success) */}
        {step <= 5 && (
          <div className="mb-10">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold text-[#008751] uppercase tracking-wider flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#008751] animate-pulse"></span>
                <span>Step {step} of 5: {steps[step - 1]?.label}</span>
              </span>
              <span className="text-xs text-slate-400 font-mono">Civic Defect Lodgement</span>
            </div>
            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
              <div
                className="bg-[#008751] h-full transition-all duration-300 rounded-full"
                style={{ width: `${(step / 5) * 100}%` }}
              />
            </div>
            <div className="grid grid-cols-5 text-center mt-2.5 text-[11px] text-slate-400">
              {steps.map((s) => (
                <div
                  key={s.num}
                  className={s.num <= step ? 'font-bold text-[#008751]' : 'font-medium'}
                >
                  {s.label}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 1: CATEGORY */}
        {step === 1 && (
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="flex items-center space-x-2 mb-1">
              <span className="text-xl">🏷️</span>
              <h2 className="text-xl font-black text-[#0F172A] tracking-tight">Select Infrastructure Category</h2>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              Choose the primary classification that matches the public defect. This automatically alerts the responsible LGA engineering department.
            </p>

            {loadingCategories ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading civic categories...</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {categories.map((cat) => {
                  const isSelected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'border-[#008751] bg-[#EAF8EF] ring-2 ring-[#008751] shadow-xs'
                          : 'border-slate-200 hover:border-emerald-300 bg-white hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-slate-900">{cat.name}</span>
                        {isSelected && <span className="text-xs text-[#008751] font-bold">✓ Selected</span>}
                      </div>
                      <div className="text-xs text-slate-500">{cat.description}</div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <Button
                disabled={!categoryId}
                onClick={() => setStep(2)}
                size="md"
                className="bg-[#008751] hover:bg-[#00663C] text-white font-bold"
              >
                Continue to Details →
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 2: DETAILS */}
        {step === 2 && (
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="flex items-center space-x-2 mb-1">
              <span className="text-xl">📝</span>
              <h2 className="text-xl font-black text-[#0F172A] tracking-tight">Defect Details & Urgency</h2>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              Provide specific information to help ward technicians triage and prepare equipment.
            </p>

            <div className="space-y-5 mb-6">
              <Input
                label="Defect Headline"
                placeholder="e.g. Deep crater pothole causing vehicular damage near market junction"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Detailed Description
                </label>
                <textarea
                  rows={4}
                  className="w-full px-3.5 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl shadow-xs focus:outline-none focus:ring-2 focus:ring-[#008751] focus:border-[#008751]"
                  placeholder="Describe dimensions, traffic hazard, blocked drainage overflow, how many days it has persisted..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Severity Assessment
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'LOW', label: 'Low', desc: 'Minor cosmetic defect' },
                    { id: 'MEDIUM', label: 'Medium', desc: 'Noticeable issue' },
                    { id: 'HIGH', label: 'High', desc: 'Hazardous condition' },
                    { id: 'CRITICAL', label: 'Critical', desc: 'Imminent public danger' }
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSeverity(s.id)}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        severity === s.id
                          ? 'border-[#008751] bg-[#EAF8EF] font-bold text-[#008751] ring-1 ring-[#008751]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{s.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{s.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-100">
              <Button variant="outline" size="md" onClick={() => setStep(1)}>
                ← Back
              </Button>
              <Button
                disabled={!title.trim() || !description.trim()}
                size="md"
                onClick={() => setStep(3)}
                className="bg-[#008751] hover:bg-[#00663C] text-white font-bold"
              >
                Continue to Photos →
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 3: PHOTOS */}
        {step === 3 && (
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="flex items-center space-x-2 mb-1">
              <span className="text-xl">📸</span>
              <h2 className="text-xl font-black text-[#0F172A] tracking-tight">Attach Photographic Evidence</h2>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              Clear photos of the defect allow LGA municipal engineers to assess materials (asphalt, concrete culvert, cabling) before dispatching field crews.
            </p>

            <div className="space-y-6 mb-6">
              {/* PRIMARY ACTION: Device Upload / Camera */}
              <div>
                <input
                  type="file"
                  id="device-photo-upload"
                  accept="image/*"
                  multiple
                  onChange={handleDeviceUpload}
                  className="hidden"
                />
                <label
                  htmlFor="device-photo-upload"
                  className="cursor-pointer border-2 border-dashed border-[#008751]/40 hover:border-[#008751] bg-[#F8FCF9] hover:bg-[#EAF8EF]/50 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center transition-all group"
                >
                  <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-emerald-200 flex items-center justify-center text-2xl mb-3 group-hover:scale-110 transition-transform text-[#008751]">
                    📷
                  </div>
                  <span className="text-sm font-bold text-slate-900 group-hover:text-[#008751] transition-colors">
                    Take Photo or Upload Image from Device
                  </span>
                  <span className="text-xs text-slate-500 mt-1 max-w-sm">
                    Tap to use your smartphone camera or select images from your device photo gallery (JPG, PNG, WEBP)
                  </span>
                  <span className="mt-3 inline-flex items-center text-xs font-bold text-[#008751] bg-white px-3 py-1.5 rounded-lg border border-[#008751]/30 shadow-xs">
                    📁 Browse Files on Device
                  </span>
                </label>
              </div>

              {/* Photo gallery preview */}
              {images.length > 0 && (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Selected Photos ({images.length})
                    </h4>
                    <span className="text-[11px] text-emerald-700 font-semibold">Ready for submission</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {images.map((img, idx) => (
                      <div key={idx} className="relative group rounded-xl overflow-hidden border-2 border-emerald-600/30 aspect-video bg-black shadow-sm">
                        <img src={img} alt="Evidence" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="absolute top-1.5 right-1.5 bg-red-600 hover:bg-red-700 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold shadow-md transition-transform group-hover:scale-110"
                          title="Remove photo"
                        >
                          ✕
                        </button>
                        <div className="absolute bottom-1 left-1 bg-black/60 backdrop-blur-xs text-[10px] text-white px-1.5 py-0.5 rounded font-mono">
                          Photo #{idx + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECONDARY / ALTERNATIVE OPTIONS */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <details className="text-xs text-slate-600">
                  <summary className="cursor-pointer font-semibold text-slate-700 hover:text-[#008751]">
                    + Or add image via direct web URL
                  </summary>
                  <div className="flex gap-2 mt-3">
                    <Input
                      placeholder="https://example.com/crater-photo.jpg"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                    />
                    <Button type="button" variant="secondary" onClick={handleAddImage} className="font-bold shrink-0">
                      Add URL
                    </Button>
                  </div>
                </details>

                <div>
                  <p className="text-[11px] text-slate-500 font-semibold mb-2">Or attach an authentic Nigerian civic reference photo:</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setImages([...images, '/images/awolowo-crater.jpg'])}
                      className="text-xs bg-white hover:bg-emerald-50 hover:text-[#008751] text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 font-semibold transition-colors shadow-xs"
                    >
                      + Awolowo Road Crater Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setImages([...images, '/images/drainage.jpg'])}
                      className="text-xs bg-white hover:bg-emerald-50 hover:text-[#008751] text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 font-semibold transition-colors shadow-xs"
                    >
                      + Urban Drainage Canal Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setImages([...images, '/images/streetlight.jpg'])}
                      className="text-xs bg-white hover:bg-emerald-50 hover:text-[#008751] text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 font-semibold transition-colors shadow-xs"
                    >
                      + Solar Streetlight Defect Photo
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-100">
              <Button variant="outline" size="md" onClick={() => setStep(2)}>
                ← Back
              </Button>
              <Button
                size="md"
                onClick={() => setStep(4)}
                className="bg-[#008751] hover:bg-[#00663C] text-white font-bold"
              >
                Continue to Location →
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 4: LOCATION */}
        {step === 4 && (
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="flex items-center space-x-2 mb-1">
              <span className="text-xl">📍</span>
              <h2 className="text-xl font-black text-[#0F172A] tracking-tight">Pinpoint Location</h2>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              Specify the street, landmark, or GPS coordinates so inspectors can locate the defect quickly.
            </p>

            <div className="space-y-4 mb-6">
              <Input
                label="Street Name & Landmark"
                placeholder="e.g. Awolowo Road opposite Kingsway Bus Stop, Ward 04, Lagos"
                value={publicArea}
                onChange={(e) => setPublicArea(e.target.value)}
                required
              />

              <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-slate-800">Precise Geolocation (Optional)</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleGetLocation}
                    className="text-xs font-bold border-emerald-300 text-[#008751] hover:bg-emerald-100/50"
                  >
                    📍 Detect My GPS Coordinates
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    placeholder="Latitude (e.g. 6.5244)"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                  />
                  <Input
                    placeholder="Longitude (e.g. 3.3792)"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-100">
              <Button variant="outline" size="md" onClick={() => setStep(3)}>
                ← Back
              </Button>
              <Button
                disabled={!publicArea.trim()}
                size="md"
                onClick={() => setStep(5)}
                className="bg-[#008751] hover:bg-[#00663C] text-white font-bold"
              >
                Review Report →
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 5: REVIEW & SUBMIT */}
        {step === 5 && (
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="flex items-center space-x-2 mb-1">
              <span className="text-xl">📋</span>
              <h2 className="text-xl font-black text-[#0F172A] tracking-tight">Review & File Incident</h2>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              Confirm all details before officially transmitting to the municipal triage queue.
            </p>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 space-y-4 mb-6 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">Category</span>
                <div className="text-sm font-bold text-slate-900">{selectedCategoryObj?.name || 'General Infrastructure'}</div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">Title</span>
                <div className="text-sm font-bold text-slate-900">{title}</div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">Description</span>
                <div className="text-slate-700 whitespace-pre-wrap leading-relaxed">{description}</div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Severity</span>
                  <Badge status={severity} />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Location Area</span>
                  <div className="text-slate-900 font-bold">{publicArea}</div>
                </div>
              </div>

              {images.length > 0 && (
                <div className="pt-3 border-t border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Attached Photographs ({images.length})
                  </span>
                  <div className="flex gap-2">
                    {images.map((img, i) => (
                      <img key={i} src={img} alt="Defect" className="w-16 h-12 object-cover rounded-lg border border-slate-300" />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-100">
              <Button variant="outline" size="md" onClick={() => setStep(4)} disabled={submitting}>
                ← Back
              </Button>
              <Button
                size="md"
                onClick={handleSubmit}
                loading={submitting}
                className="bg-[#008751] hover:bg-[#00663C] text-white font-bold px-6 shadow-md"
              >
                Submit Official Report 🚀
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 6: SUCCESS */}
        {step === 6 && createdReport && (
          <Card className="p-8 text-center bg-white border border-slate-200 shadow-xl rounded-2xl">
            <div className="w-16 h-16 bg-[#EAF8EF] text-[#008751] rounded-full flex items-center justify-center mx-auto mb-4 font-bold text-3xl shadow-inner border border-emerald-200">
              ✓
            </div>
            <h2 className="text-2xl font-black text-[#0F172A] mb-1 tracking-tight">Report Lodged Successfully</h2>
            <p className="text-xs text-slate-500 mb-6 max-w-md mx-auto">
              Your civic report has been committed to the official LGA incident ledger and assigned a reference tracking code.
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 max-w-md mx-auto text-left mb-6 space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Reference ID:</span>
                <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                  #{createdReport.id}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Initial Status:</span>
                <Badge status="SUBMITTED" />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Category:</span>
                <span className="font-bold text-slate-800">{createdReport.categoryName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Timestamp:</span>
                <span className="text-slate-700 font-mono">{new Date(createdReport.createdAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <Link href={`/report/${createdReport.id}`}>
                <Button size="md" className="w-full sm:w-auto bg-[#008751] hover:bg-[#00663C] text-white font-bold">
                  View Live Tracking File →
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="outline" size="md" className="w-full sm:w-auto font-semibold">
                  Return to Resident Dashboard
                </Button>
              </Link>
            </div>
          </Card>
        )}
      </div>
    </Layout>
  );
}

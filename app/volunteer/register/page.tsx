'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { StepIndicator } from '@/components/emergency/step-indicator'
import { Shield, CheckCircle2, Lock, Upload, Ambulance, Zap, Heart } from 'lucide-react'
import { Navbar } from '@/components/landing/navbar'

interface FormData {
  fullName: string
  phone: string
  email: string
  password: string
  confirmPassword: string
  photo?: File
  credentialType: string
  document?: File
  bio: string
  location: string
  agreeResponsibilities: boolean
  agreeTerms: boolean
}

const credentialTypes = ['Doctor', 'Nurse', 'NCC Cadet', 'Paramedic', 'First Aid Certified', 'Volunteer Driver']

const badges = [
  { icon: Ambulance, name: 'First Responder' },
  { icon: Zap, name: 'Quick Draw' },
  { icon: Heart, name: 'Life Saver' },
]

export default function VolunteerRegisterPage() {
  const [currentStep, setCurrentStep] = useState(1)
  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
    credentialType: '',
    bio: '',
    location: '',
    agreeResponsibilities: false,
    agreeTerms: false,
  })

  const [photoPreview, setPhotoPreview] = useState<string>('')
  const [documentName, setDocumentName] = useState<string>('')

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target
    if (type === 'checkbox') {
      setFormData((prev) => ({
        ...prev,
        [name]: (e.target as HTMLInputElement).checked,
      }))
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }))
    }
  }

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setFormData((prev) => ({ ...prev, photo: file }))
      const reader = new FileReader()
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleDocumentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setFormData((prev) => ({ ...prev, document: file }))
      setDocumentName(file.name)
    }
  }

  const canProceed = () => {
    if (currentStep === 1) {
      return (
        formData.fullName &&
        formData.phone &&
        formData.email &&
        formData.password &&
        formData.confirmPassword &&
        formData.password === formData.confirmPassword
      )
    }
    if (currentStep === 2) {
      return formData.credentialType && formData.bio && documentName
    }
    if (currentStep === 3) {
      return formData.location && formData.agreeResponsibilities && formData.agreeTerms
    }
    return false
  }

  const handleSubmit = () => {
    if (canProceed()) {
      alert('Registration successful! Redirecting to dashboard...')
      // Here you would typically make an API call
    }
  }

  return (
    <div className="min-h-screen bg-black">
      <Navbar />
      
      <div className="pt-20 pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h1 className="font-syne font-800 text-4xl md:text-5xl text-white mb-2">Join as a First Responder</h1>
            <p className="font-dm-sans text-gray-400">
              You'll be helping save lives within your city. You are legally protected.
            </p>
          </motion.div>

          {/* Step Indicator */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mb-12"
          >
            <StepIndicator currentStep={currentStep - 1} totalSteps={3} />
          </motion.div>

          {/* Two Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* Left: Form */}
            <div className="lg:col-span-2">
              <AnimatePresence mode="wait">
                {/* Step 1: Personal Info */}
                {currentStep === 1 && (
                  <motion.div
                    key="step1"
                    initial={{ opacity: 0, x: 100 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    className="space-y-6"
                  >
                    <h2 className="font-syne font-800 text-2xl text-white">Personal Information</h2>

                    {/* Photo Upload */}
                    <div>
                      <label className="block font-dm-sans font-600 text-white mb-3">Profile Photo</label>
                      <div className="relative">
                        <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-[rgba(255,255,255,0.2)] rounded-xl cursor-pointer hover:border-red-primary/50 transition-colors bg-bg-elevated/50">
                          {photoPreview ? (
                            <div className="relative w-full h-full">
                              <img
                                src={photoPreview}
                                alt="Preview"
                                className="w-full h-full object-cover rounded-lg"
                              />
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-8">
                              <Upload className="w-8 h-8 text-gray-400 mb-2" />
                              <p className="font-dm-sans text-gray-400 text-sm">Upload your photo</p>
                            </div>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Form Fields */}
                    {[
                      { name: 'fullName', label: 'Full Name', type: 'text' },
                      { name: 'phone', label: 'Phone Number', type: 'tel' },
                      { name: 'email', label: 'Email Address', type: 'email' },
                      { name: 'password', label: 'Password', type: 'password' },
                      { name: 'confirmPassword', label: 'Confirm Password', type: 'password' },
                    ].map((field) => (
                      <div key={field.name}>
                        <label className="block font-dm-sans font-600 text-white mb-2">{field.label}</label>
                        <input
                          type={field.type}
                          name={field.name}
                          value={formData[field.name as keyof FormData] as string}
                          onChange={handleInputChange}
                          placeholder={`Enter ${field.label.toLowerCase()}`}
                          className="w-full px-4 py-3 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans placeholder-gray-600 focus:border-red-primary focus:ring-2 focus:ring-red-primary/30 outline-none"
                        />
                      </div>
                    ))}
                  </motion.div>
                )}

                {/* Step 2: Credentials */}
                {currentStep === 2 && (
                  <motion.div
                    key="step2"
                    initial={{ opacity: 0, x: 100 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    className="space-y-6"
                  >
                    <h2 className="font-syne font-800 text-2xl text-white">Your Credentials</h2>

                    {/* Credential Type */}
                    <div>
                      <label className="block font-dm-sans font-600 text-white mb-2">Credential Type</label>
                      <select
                        name="credentialType"
                        value={formData.credentialType}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans focus:border-red-primary outline-none"
                      >
                        <option value="">Select credential type...</option>
                        {credentialTypes.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Document Upload */}
                    <div>
                      <label className="block font-dm-sans font-600 text-white mb-3">Upload ID + Certificate</label>
                      <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-[rgba(255,255,255,0.2)] rounded-xl cursor-pointer hover:border-red-primary/50 transition-colors">
                        {documentName ? (
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-6 h-6 text-green-safe" />
                            <p className="font-dm-sans text-green-safe text-sm">{documentName}</p>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center py-6">
                            <Upload className="w-8 h-8 text-gray-400 mb-2" />
                            <p className="font-dm-sans text-gray-400 text-sm">Drag or click to upload</p>
                          </div>
                        )}
                        <input
                          type="file"
                          onChange={handleDocumentUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Bio */}
                    <div>
                      <label className="block font-dm-sans font-600 text-white mb-2">Brief Bio (Optional)</label>
                      <textarea
                        name="bio"
                        value={formData.bio}
                        onChange={handleInputChange}
                        placeholder="Tell us about your experience..."
                        className="w-full px-4 py-3 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans placeholder-gray-600 focus:border-red-primary outline-none resize-none min-h-24"
                      />
                    </div>
                  </motion.div>
                )}

                {/* Step 3: Location & Consent */}
                {currentStep === 3 && (
                  <motion.div
                    key="step3"
                    initial={{ opacity: 0, x: 100 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    className="space-y-6"
                  >
                    <h2 className="font-syne font-800 text-2xl text-white">Final Step</h2>

                    {/* Location Input */}
                    <div>
                      <label className="block font-dm-sans font-600 text-white mb-2">City/Location</label>
                      <input
                        type="text"
                        name="location"
                        value={formData.location}
                        onChange={handleInputChange}
                        placeholder="Enter your city"
                        className="w-full px-4 py-3 bg-bg-elevated border border-[rgba(255,255,255,0.07)] text-white rounded-xl font-dm-sans placeholder-gray-600 focus:border-red-primary outline-none"
                      />
                    </div>

                    {/* Good Samaritan Info */}
                    <motion.div
                      initial={{ scale: 0.95 }}
                      animate={{ scale: 1 }}
                      className="card-base p-6 space-y-3"
                    >
                      <div className="flex items-start gap-3">
                        <Shield className="w-6 h-6 text-green-safe flex-shrink-0 mt-1" />
                        <div>
                          <h3 className="font-dm-sans font-600 text-green-safe mb-2">Legal Protection</h3>
                          <ul className="space-y-1 text-sm text-gray-300">
                            <li>• All volunteers are covered under Good Samaritan Law</li>
                            <li>• Protection against legal liability</li>
                            <li>• Verified and background-checked</li>
                          </ul>
                        </div>
                      </div>
                    </motion.div>

                    {/* Checkboxes */}
                    <div className="space-y-3">
                      {[
                        {
                          name: 'agreeResponsibilities',
                          label: 'I understand my responsibilities as a volunteer',
                        },
                        {
                          name: 'agreeTerms',
                          label: 'I agree to the Good Samaritan Law terms',
                        },
                      ].map((item) => (
                        <label key={item.name} className="flex items-center gap-3 cursor-pointer group">
                          <input
                            type="checkbox"
                            name={item.name}
                            checked={formData[item.name as keyof FormData] as boolean}
                            onChange={handleInputChange}
                            className="w-5 h-5 rounded border-[rgba(255,255,255,0.2)] cursor-pointer"
                          />
                          <span className="font-dm-sans text-white group-hover:text-red-primary transition-colors">
                            {item.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Navigation Buttons */}
              <div className="flex gap-4 mt-12">
                {currentStep > 1 && (
                  <button
                    onClick={() => setCurrentStep((prev) => prev - 1)}
                    className="flex-1 px-6 py-3 border border-[rgba(255,255,255,0.2)] text-white font-dm-sans font-600 rounded-xl hover:border-white transition-colors"
                  >
                    Previous
                  </button>
                )}
                <button
                  onClick={() => {
                    if (currentStep < 3) {
                      setCurrentStep((prev) => prev + 1)
                    } else {
                      handleSubmit()
                    }
                  }}
                  disabled={!canProceed()}
                  className="flex-1 px-6 py-3 bg-red-primary text-white font-dm-sans font-600 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-red-glow transition-all"
                >
                  {currentStep === 3 ? 'COMPLETE REGISTRATION' : 'Next'}
                </button>
              </div>
            </div>

            {/* Right: Benefits & Badges */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="hidden lg:flex flex-col space-y-8"
            >
              {/* Benefits */}
              <div className="card-base p-6 space-y-4">
                <h3 className="font-dm-sans font-600 text-white mb-4">What you get</h3>
                {[
                  'Legal protection under Good Samaritan Act',
                  'Verified badge on your profile',
                  'Points + badges for every response',
                  'Make a difference in under 3 minutes',
                ].map((benefit, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-start gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5 text-green-safe flex-shrink-0 mt-0.5" />
                    <p className="font-dm-sans text-sm text-gray-300">{benefit}</p>
                  </motion.div>
                ))}
              </div>

              {/* Badge Preview */}
              <div className="space-y-3">
                <p className="font-dm-sans font-600 text-white text-sm">Start earning from your first response</p>
                <div className="grid grid-cols-3 gap-2">
                  {badges.map((badge, i) => (
                    <motion.div
                      key={i}
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: i * 0.1 }}
                      className="card-base p-3 text-center space-y-1 relative overflow-hidden group rounded-xl opacity-60"
                    >
                      <div className="relative flex items-center justify-center">
                        <badge.icon className="w-6 h-6 badge-icon-locked" strokeWidth={1.5} />
                      </div>
                      <p className="font-dm-sans text-xs text-gray-400">{badge.name}</p>
                      <Lock className="w-3 h-3 text-gray-500 mx-auto" />
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  )
}

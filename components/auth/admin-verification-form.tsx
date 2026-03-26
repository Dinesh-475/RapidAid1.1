'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveAdminVerification } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, CheckCircle2, FileText } from 'lucide-react'

export function AdminVerificationForm() {
  const router = useRouter()
  const [step, setStep] = useState<'type' | 'id' | 'license' | 'complete'>('type')
  const [driverType, setDriverType] = useState<'standard' | 'delivery'>('standard')
  const [idVerificationType, setIdVerificationType] = useState<'number' | 'document'>('number')
  const [idNumber, setIdNumber] = useState('')
  const [idDocument, setIdDocument] = useState<File | null>(null)
  const [licenseDocument, setLicenseDocument] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const stepVariants = {
    enter: { opacity: 0, y: 20 },
    center: { opacity: 1, y: 0, transition: { duration: 0.4 } },
    exit: { opacity: 0, y: -20, transition: { duration: 0.3 } },
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'id' | 'license') => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setError('File must be less than 10MB')
        return
      }
      if (type === 'id') setIdDocument(file)
      if (type === 'license') setLicenseDocument(file)
    }
  }

  const handleTypeSelection = () => {
    if (driverType === 'delivery' && !licenseDocument) {
      setError('License selection is required for delivery drivers')
      return
    }
    setError('')
    setStep('id')
  }

  const handleIdVerification = () => {
    if (idVerificationType === 'number' && !idNumber.trim()) {
      setError('Please enter your ID number')
      return
    }
    if (idVerificationType === 'document' && !idDocument) {
      setError('Please upload an ID document')
      return
    }
    setError('')
    
    if (driverType === 'delivery') {
      setStep('license')
    } else {
      completeVerification()
    }
  }

  const handleLicenseVerification = () => {
    if (!licenseDocument) {
      setError('Please upload your driver license')
      return
    }
    setError('')
    completeVerification()
  }

  const completeVerification = () => {
    setIsLoading(true)
    saveAdminVerification({
      idNumber,
      idDocument,
      licenseDocument,
      driverType,
      verificationComplete: true,
    })

    setTimeout(() => {
      setIsLoading(false)
      setStep('complete')
    }, 1000)
  }

  const handleComplete = () => {
    router.push('/admin/dashboard')
  }

  return (
    <div className="w-full max-w-2xl space-y-6">
      {/* Progress Steps */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2">
        {(['type', 'id', ...(driverType === 'delivery' ? ['license'] : []), 'complete'] as const).map(
          (s, i, arr) => (
            <div key={s} className="flex items-center flex-1">
              <motion.div
                className={`h-10 w-10 rounded-full flex items-center justify-center font-bold transition-all ${
                  step === s
                    ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/50 scale-110'
                    : arr.indexOf(step) > arr.indexOf(s)
                    ? 'bg-green-500/20 text-green-400'
                    : 'bg-white/5 text-white/40'
                }`}
                whileHover={{ scale: 1.05 }}
              >
                {i + 1}
              </motion.div>
              {i < arr.length - 1 && (
                <motion.div
                  className={`flex-1 h-1 mx-2 transition-colors ${
                    arr.indexOf(step) > arr.indexOf(s) ? 'bg-green-500/20' : 'bg-white/10'
                  }`}
                />
              )}
            </div>
          )
        )}
      </motion.div>

      {/* Content */}
      <AnimatePresence mode="wait">
        {/* Step 1: Driver Type Selection */}
        {step === 'type' && (
          <motion.div key="type" variants={stepVariants} initial="enter" animate="center" exit="exit">
            <Card className="bg-black border-white/10">
              <CardHeader>
                <CardTitle>Verify Your Account</CardTitle>
                <CardDescription>Select your role and verification method</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">I am a:</label>
                  <div className="grid grid-cols-2 gap-3">
                    {(['standard', 'delivery'] as const).map((type) => (
                      <motion.button
                        key={type}
                        type="button"
                        onClick={() => {
                          setDriverType(type)
                          setError('')
                        }}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={`p-4 rounded-lg border-2 transition-all text-center ${
                          driverType === type
                            ? 'border-blue-500 bg-blue-500/10 text-white'
                            : 'border-white/10 bg-white/5 text-white/60 hover:border-white/20'
                        }`}
                      >
                        <div className="font-semibold">
                          {type === 'standard' ? 'Standard Volunteer' : 'Delivery Driver'}
                        </div>
                        <div className="text-xs mt-1">
                          {type === 'standard' ? 'Emergency responder' : 'Ola/Uber driver'}
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {error && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm"
                  >
                    {error}
                  </motion.div>
                )}

                <motion.button
                  onClick={handleTypeSelection}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-3 rounded-lg"
                >
                  Continue
                </motion.button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 2: ID Verification */}
        {step === 'id' && (
          <motion.div key="id" variants={stepVariants} initial="enter" animate="center" exit="exit">
            <Card className="bg-black border-white/10">
              <CardHeader>
                <CardTitle>ID Verification</CardTitle>
                <CardDescription>Verify your identity with ID number or document</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Verification Method:</label>
                  <div className="grid grid-cols-2 gap-3">
                    {(['number', 'document'] as const).map((method) => (
                      <motion.button
                        key={method}
                        type="button"
                        onClick={() => {
                          setIdVerificationType(method)
                          setError('')
                        }}
                        className={`p-3 rounded-lg border-2 transition-all ${
                          idVerificationType === method
                            ? 'border-blue-500 bg-blue-500/10'
                            : 'border-white/10 bg-white/5 hover:border-white/20'
                        }`}
                      >
                        {method === 'number' ? 'ID Number' : 'Upload Document'}
                      </motion.button>
                    ))}
                  </div>
                </div>

                {idVerificationType === 'number' ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                    <label htmlFor="idNumber" className="text-sm font-medium">
                      Enter ID Number
                    </label>
                    <input
                      id="idNumber"
                      type="text"
                      placeholder="XXXX-XXXX-XXXX"
                      value={idNumber}
                      onChange={(e) => setIdNumber(e.target.value)}
                      className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/40"
                    />
                  </motion.div>
                ) : (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                    <label className="text-sm font-medium">Upload ID Document</label>
                    <label className="flex flex-col items-center justify-center w-full px-4 py-6 border-2 border-dashed border-white/10 rounded-lg cursor-pointer hover:border-blue-500/50 transition-colors">
                      <Upload className="w-6 h-6 mb-2 text-white/40" />
                      <span className="text-white/60">
                        {idDocument ? idDocument.name : 'Click to upload or drag'}
                      </span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => handleFileChange(e, 'id')}
                        accept=".pdf,.jpg,.jpeg,.png"
                      />
                    </label>
                  </motion.div>
                )}

                {error && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm"
                  >
                    {error}
                  </motion.div>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => setStep('type')}
                    className="flex-1 border border-white/10 text-white py-2 rounded-lg hover:bg-white/5"
                  >
                    Back
                  </button>
                  <motion.button
                    onClick={handleIdVerification}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 rounded-lg"
                  >
                    {driverType === 'delivery' ? 'Continue to License' : 'Verify'}
                  </motion.button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 3: License Upload (Delivery Drivers Only) */}
        {step === 'license' && driverType === 'delivery' && (
          <motion.div key="license" variants={stepVariants} initial="enter" animate="center" exit="exit">
            <Card className="bg-black border-white/10">
              <CardHeader>
                <CardTitle>Upload Driver License</CardTitle>
                <CardDescription>Upload your valid driver's license</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <label className="flex flex-col items-center justify-center w-full px-4 py-8 border-2 border-dashed border-white/10 rounded-lg cursor-pointer hover:border-blue-500/50 transition-colors">
                  <FileText className="w-8 h-8 mb-2 text-white/40" />
                  <span className="text-white/60 text-center">
                    {licenseDocument ? licenseDocument.name : 'Click to upload your driver license'}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => handleFileChange(e, 'license')}
                    accept=".pdf,.jpg,.jpeg,.png"
                  />
                </label>

                {error && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm"
                  >
                    {error}
                  </motion.div>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => setStep('id')}
                    className="flex-1 border border-white/10 text-white py-2 rounded-lg hover:bg-white/5"
                  >
                    Back
                  </button>
                  <motion.button
                    onClick={handleLicenseVerification}
                    disabled={isLoading}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white font-medium py-2 rounded-lg"
                  >
                    {isLoading ? 'Verifying...' : 'Complete Verification'}
                  </motion.button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 4: Complete */}
        {step === 'complete' && (
          <motion.div key="complete" variants={stepVariants} initial="enter" animate="center" exit="exit">
            <Card className="bg-black border-white/10">
              <CardContent className="pt-12 pb-8 text-center space-y-4">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 200 }}
                  className="flex justify-center"
                >
                  <CheckCircle2 className="w-16 h-16 text-green-500" />
                </motion.div>
                <div>
                  <h2 className="text-2xl font-bold mb-2">Verification Complete!</h2>
                  <p className="text-white/60">Your identity has been verified successfully.</p>
                </div>
                <motion.button
                  onClick={handleComplete}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full bg-green-500 hover:bg-green-600 text-white font-medium py-3 rounded-lg mt-6"
                >
                  Go to Admin Dashboard
                </motion.button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

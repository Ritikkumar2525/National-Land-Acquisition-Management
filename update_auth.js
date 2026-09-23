const fs = require('fs');

// UPDATE LOGIN PAGE
let loginContent = fs.readFileSync('src/app/login/page.tsx', 'utf8');

loginContent = loginContent.replace(
  "const [step, setStep] = useState<'form' | 'phone-otp' | 'google-otp'>('form');",
  "const [step, setStep] = useState<'form' | 'email-otp' | 'google-otp'>('form');"
);

loginContent = loginContent.replace(
  "const [identifier, setIdentifier] = useState(''); // Email or Phone",
  "const [identifier, setIdentifier] = useState(''); // Email Address"
);

// Remove unused state
loginContent = loginContent.replace(/  const \[password, setPassword\] = useState\(''\);\n/, '');
loginContent = loginContent.replace(/  const \[showPassword, setShowPassword\] = useState\(false\);\n/, '');
loginContent = loginContent.replace(/  const \[isOtpLogin, setIsOtpLogin\] = useState\(false\);\n/, '');

// Handle submit
loginContent = loginContent.replace(
  /  const handleInitialSubmit = \(e: React\.FormEvent\) => {[\s\S]*?  };/,
  `  const handleInitialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStep('email-otp');
  };`
);

// Form
let newForm = `              <form onSubmit={handleInitialSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-[10px]  text-white/50 uppercase tracking-wider">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full bg-transparent border-b border-white/10 text-white text-sm placeholder:text-white/20 pb-1.5 focus:outline-none focus:border-[#FB6B3C] transition-colors"
                    required
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input type="checkbox" className="w-3.5 h-3.5 rounded border-white/20 bg-transparent text-[#FB6B3C] focus:ring-[#FB6B3C]/50 focus:ring-offset-0 cursor-pointer" />
                    <span className="text-[11px] text-white/70 group-hover:text-white transition-colors">Keep me logged in</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#FB6B3C] hover:bg-[#ff865e] text-white text-sm font-medium py-2.5 rounded-lg transition-all active:scale-[0.98] mt-3"
                >
                  Send OTP
                </button>`;

loginContent = loginContent.replace(
  /              <form onSubmit={handleInitialSubmit} className="space-y-5">[\s\S]*?Send OTP" : "Log in now"}\n                <\/button>/,
  newForm
);

loginContent = loginContent.replace(
  "{(step === 'phone-otp' || step === 'google-otp') && (",
  "{(step === 'email-otp' || step === 'google-otp') && ("
);

loginContent = loginContent.replace(
  "{step === 'phone-otp' \n                  ? `We've sent a 6-digit code to your phone number ${identifier ? `(${identifier})` : ''}.` \n                  : `Please verify the OTP sent to your Gmail address to securely connect your Google account.`}",
  "{step === 'email-otp' \n                  ? `We've sent a 6-digit code to your email address ${identifier ? `(${identifier})` : ''}.` \n                  : `Please verify the OTP sent to your Gmail address to securely connect your Google account.`}"
);

// Fix unused lucide imports
loginContent = loginContent.replace(/Eye, EyeOff, /, '');


fs.writeFileSync('src/app/login/page.tsx', loginContent);

// UPDATE SIGNUP PAGE
let signupContent = fs.readFileSync('src/app/signup/page.tsx', 'utf8');

signupContent = signupContent.replace(
  "const [step, setStep] = useState<'form' | 'phone-otp' | 'google-otp'>('form');",
  "const [step, setStep] = useState<'form' | 'email-otp' | 'google-otp'>('form');"
);

// Remove unused state
signupContent = signupContent.replace(/  const \[phone, setPhone\] = useState\(''\);\n/, '');
signupContent = signupContent.replace(/  const \[password, setPassword\] = useState\(''\);\n/, '');
signupContent = signupContent.replace(/  const \[showPassword, setShowPassword\] = useState\(false\);\n/, '');

// Handle submit
signupContent = signupContent.replace(
  /  const handleInitialSubmit = \(e: React\.FormEvent\) => {[\s\S]*?  };/,
  `  const handleInitialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStep('email-otp');
  };`
);

// Remove Phone Number and Password fields
signupContent = signupContent.replace(
  /                <div className="space-y-1.5">\n                  <label className="text-\[10px\]  text-white\/50 uppercase tracking-wider">Phone Number<\/label>[\s\S]*?<\/button>\n                <\/div>/,
  ""
);

signupContent = signupContent.replace(
  "{(step === 'phone-otp' || step === 'google-otp') && (",
  "{(step === 'email-otp' || step === 'google-otp') && ("
);

signupContent = signupContent.replace(
  "{step === 'phone-otp' \n                  ? `We've sent a 6-digit code to your phone number ${phone ? `(${phone})` : ''}.` \n                  : `Please verify the OTP sent to your Gmail address to securely connect your Google account.`}",
  "{step === 'email-otp' \n                  ? `We've sent a 6-digit code to your email address ${email ? `(${email})` : ''}.` \n                  : `Please verify the OTP sent to your Gmail address to securely connect your Google account.`}"
);

// Fix unused lucide imports
signupContent = signupContent.replace(/Eye, EyeOff, /, '');

fs.writeFileSync('src/app/signup/page.tsx', signupContent);
console.log('Successfully updated auth pages to email OTP');

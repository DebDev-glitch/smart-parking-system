// Smart Parking System frontend interactions
// Integrates auth, slot selection, and payment flows with Django REST APIs.

document.addEventListener('DOMContentLoaded', () => {
  const API_BASE_URL = 'http://127.0.0.1:8000/api/';

  const STORAGE_KEYS = {
    token: 'token',
    vehicleType: 'vehicle_type',
    slotId: 'slot_id',
    slotNumber: 'slot_number'
  };

  initLoginAndRegister();
  initParkingTypeSelection();
  initSlotsSelection();
  initPaymentPage();

  function getToken() {
    return localStorage.getItem(STORAGE_KEYS.token);
  }

  function authHeaders(extraHeaders = {}) {
    const token = getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Token ${token}` } : {}),
      ...extraHeaders
    };
  }

  async function fetchWithAuth(endpoint, options = {}) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: authHeaders(options.headers || {})
    });

    let data = null;
    try {
      data = await response.json();
    } catch (_error) {
      data = null;
    }

    if (!response.ok) {
      const message = data?.detail || data?.message || 'Request failed. Please try again.';
      throw new Error(message);
    }

    return data;
  }

  function initLoginAndRegister() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const registerError = document.getElementById('registerError');

    const registerName = document.getElementById('fullName');
    const registerEmail = document.getElementById('registerEmail');
    const registerPhone = document.getElementById('registerPhone');
    const registerGender = document.getElementById('gender');
    const registerAge = document.getElementById('age');

    const loginEmail = document.getElementById('loginEmail');
    const loginPassword = document.getElementById('loginPassword');

    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirmPassword');
    const sendOtpButton = document.getElementById('sendOtpBtn');
    const otpGroup = document.getElementById('otpGroup');
    const otpInput = document.getElementById('otpInput');
    const otpMessage = document.getElementById('otpMessage');

    if (loginForm) {
      loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        try {
          const response = await fetch(`${API_BASE_URL}login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: loginEmail?.value.trim() || '',
              password: loginPassword?.value || ''
            })
          });

          const data = await response.json();
          if (!response.ok || !data?.token) {
            throw new Error(data?.detail || data?.message || 'Login failed.');
          }

          localStorage.setItem(STORAGE_KEYS.token, data.token);
          window.location.href = 'dashboard.html';
        } catch (error) {
          alert(error.message || 'Login failed. Please check credentials.');
        }
      });
    }

    // Password strength checker kept unchanged in behavior.
    if (passwordInput) {
      const rules = {
        ruleLength: (value) => value.length >= 8,
        ruleUpper: (value) => /[A-Z]/.test(value),
        ruleLower: (value) => /[a-z]/.test(value),
        ruleNumber: (value) => /[0-9]/.test(value),
        ruleSpecial: (value) => /[^A-Za-z0-9]/.test(value)
      };

      passwordInput.addEventListener('input', (event) => {
        const passwordValue = event.target.value;

        Object.entries(rules).forEach(([ruleId, validateRule]) => {
          const ruleItem = document.getElementById(ruleId);
          if (!ruleItem) return;
          ruleItem.classList.toggle('valid', validateRule(passwordValue));
        });
      });
    }

    // OTP UI is frontend-only.
    if (sendOtpButton && otpGroup && otpMessage) {
      sendOtpButton.addEventListener('click', () => {
        otpGroup.classList.remove('d-none');
        otpMessage.classList.remove('d-none');
        otpInput?.focus();
      });
    }

    if (registerForm) {
      registerForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const password = passwordInput?.value ?? '';
        const confirmPassword = confirmPasswordInput?.value ?? '';

        if (registerError) registerError.classList.add('d-none');

        if (password !== confirmPassword) {
          showRegisterError('Passwords do not match.');
          return;
        }

        try {
          const payload = {
            name: registerName?.value.trim() || '',
            email: registerEmail?.value.trim() || '',
            phone: registerPhone?.value.trim() || '',
            gender: registerGender?.value || '',
            age: registerAge?.value || '',
            password
          };

          const response = await fetch(`${API_BASE_URL}register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            throw new Error(data?.detail || data?.message || 'Registration failed.');
          }

          alert('Registration successful');
          window.location.href = 'login.html';
        } catch (error) {
          showRegisterError(error.message || 'Registration failed. Please try again.');
        }
      });
    }

    function showRegisterError(message) {
      if (!registerError) return;
      registerError.textContent = message;
      registerError.classList.remove('d-none');
    }
  }

  function initParkingTypeSelection() {
    const selectionButtons = document.querySelectorAll('.select-vehicle-btn');
    if (!selectionButtons.length) return;

    selectionButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const vehicleType = button.dataset.vehicle;
        localStorage.setItem(STORAGE_KEYS.vehicleType, vehicleType);
        localStorage.removeItem(STORAGE_KEYS.slotId);
        localStorage.removeItem(STORAGE_KEYS.slotNumber);
        window.location.href = 'slots.html';
      });
    });
  }

  async function initSlotsSelection() {
    const slotsGrid = document.getElementById('slotsGrid');
    if (!slotsGrid) return;

    const subtitle = document.getElementById('slotsSubtitle');
    const proceedWrap = document.getElementById('proceedPaymentWrap');
    const proceedButton = document.getElementById('proceedPaymentBtn');

    const vehicleType = localStorage.getItem(STORAGE_KEYS.vehicleType);
    const token = getToken();

    if (!token) {
      alert('Please login first.');
      window.location.href = 'login.html';
      return;
    }

    if (!vehicleType) {
      window.location.href = 'parking.html';
      return;
    }

    if (subtitle) subtitle.textContent = `${vehicleType} selected • Choose an available slot.`;

    try {
      const slots = await fetchWithAuth(`slots?vehicle_type=${vehicleType}`, { method: 'GET' });
      let selectedSlotId = localStorage.getItem(STORAGE_KEYS.slotId) || '';

      slotsGrid.innerHTML = '';

      slots.forEach((slot) => {
        const slotElement = document.createElement('button');
        slotElement.type = 'button';
        slotElement.className = 'slot-box';
        slotElement.textContent = slot.slot_number;

        if (slot.is_available) {
          slotElement.classList.add('available');
          slotElement.addEventListener('click', () => {
            document.querySelectorAll('.slot-box.selected').forEach((active) => active.classList.remove('selected'));
            slotElement.classList.add('selected');
            selectedSlotId = String(slot.id);
            localStorage.setItem(STORAGE_KEYS.slotId, selectedSlotId);
            localStorage.setItem(STORAGE_KEYS.slotNumber, slot.slot_number);
            proceedWrap?.classList.remove('d-none');
          });
        } else {
          slotElement.classList.add('booked');
          slotElement.addEventListener('click', () => {
            alert('Slot not available');
          });
        }

        if (selectedSlotId === String(slot.id) && slot.is_available) {
          slotElement.classList.add('selected');
          proceedWrap?.classList.remove('d-none');
        }

        slotsGrid.appendChild(slotElement);
      });

      if (proceedButton) {
        proceedButton.addEventListener('click', () => {
          if (!selectedSlotId) return;
          window.location.href = 'payment.html';
        });
      }
    } catch (error) {
      alert(error.message || 'Failed to load slots.');
    }
  }

  function initPaymentPage() {
    const durationSelect = document.getElementById('duration');
    if (!durationSelect) return;

    const summaryVehicle = document.getElementById('summaryVehicle');
    const summarySlot = document.getElementById('summarySlot');
    const totalCost = document.getElementById('totalCost');
    const payUpiBtn = document.getElementById('payUpiBtn');
    const payCardBtn = document.getElementById('payCardBtn');

    const vehicleType = localStorage.getItem(STORAGE_KEYS.vehicleType);
    const slotId = localStorage.getItem(STORAGE_KEYS.slotId);
    const slotNumber = localStorage.getItem(STORAGE_KEYS.slotNumber);

    if (!vehicleType || !slotId || !slotNumber) {
      window.location.href = 'parking.html';
      return;
    }

    if (summaryVehicle) summaryVehicle.textContent = vehicleType;
    if (summarySlot) summarySlot.textContent = slotNumber;

    const hourlyRate = vehicleType === 'CAR' ? 40 : 20;

    const updateTotal = () => {
      const duration = Number(durationSelect.value);
      const total = hourlyRate * duration;
      if (totalCost) totalCost.textContent = `₹${total}`;
    };

    durationSelect.addEventListener('change', updateTotal);
    updateTotal();

    const handlePayment = async (paymentMethod) => {
      try {
        const token = getToken();
        if (!token) {
          alert('Please login first.');
          window.location.href = 'login.html';
          return;
        }

        const hours = Number(durationSelect.value);
        const booking = await fetchWithAuth('book', {
          method: 'POST',
          body: JSON.stringify({
            slot_id: Number(slotId),
            hours,
            vehicle_type: vehicleType
          })
        });

        const bookingId = booking?.booking_id;
        if (!bookingId) {
          throw new Error('Booking failed.');
        }

        await fetchWithAuth('pay', {
          method: 'POST',
          body: JSON.stringify({
            booking_id: bookingId,
            payment_method: paymentMethod
          })
        });

        window.location.href = 'success.html';
      } catch (error) {
        alert(error.message || 'Payment failed.');
      }
    };

    payUpiBtn?.addEventListener('click', () => handlePayment('UPI'));
    payCardBtn?.addEventListener('click', () => handlePayment('CARD'));
  }
});

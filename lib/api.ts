'use client';

import React, { useState, useEffect } from 'react';



const getRawApiUrl = () => {
  let url = process.env.NEXT_PUBLIC_API_URL || 'https://buchi-bck.onrender.com/api';
  url = url.replace(/\[.*?\]\(.*?\)/g, '').replace(/[\[\]]/g, '').trim();
  if (!url || !url.startsWith('http')) {
    url = 'https://buchi-bck.onrender.com/api';
  }
  return url.replace(/([^:]\/)\/+/g, '$1').replace(/\/$/, '');
};






// Update your fetch helper wrapper to handle 401 errors automatically
export async function apiRequest(endpoint: string, options: RequestInit = {}) {
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    // Token is expired or invalid — clear storage and send back to login
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      window.location.href = '/login'; // Adjust to your login route
    }
    throw new Error('Session expired. Please log in again.');
  }

  return res;
}

const API_URL = 'https://buchi-bck.onrender.com/api';
function getHeaders() {
  return {
    'Authorization': `Bearer ${typeof window !== 'undefined' ? localStorage.getItem('access_token') : ''}`,
    'Content-Type': 'application/json',
  };
}


// Force the absolute Render backend URL so it NEVER hits Next.js routing


export function getAuthHeaders() {
  // FIX: Make sure the key matches ('access_token')
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return headers;
}

// --- AUTHENTICATION & USER PROFILE ---

export async function registerUser(userData: { 
  email: string; 
  username: string; 
  password: string; 
  phone_number?: string;
  country?: string;
  payout_address?: string;
  referred_by?: string;
}) {
  const res = await fetch(`${API_URL}/accounts/register/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData),
  });
  if (!res.ok) {
    const errorData = await res.json();
    throw new Error(JSON.stringify(errorData) || 'Registration failed');
  }
  return res.json();
}



export async function loginUser(credentials: { email: string; password: string }) {
  const res = await fetch(`${API_URL}/accounts/login/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });

  if (!res.ok) throw new Error('Invalid email or password');

  const data = await res.json();
  if (typeof window !== 'undefined') {
    localStorage.setItem('access_token', data.access);
    localStorage.setItem('refresh_token', data.refresh);
  }

  const isAdminEmail = credentials.email.trim().toLowerCase() === 'admin@crystalsinvestments.org';

  try {
    const profileRes = await fetch(`${API_URL}/accounts/profile/`, {
      headers: { 'Authorization': `Bearer ${data.access}` },
    });
    if (profileRes.ok) {
      const profile = await profileRes.json();
      return { 
        ...data, 
        is_staff: Boolean(isAdminEmail || profile.is_staff || profile.is_superuser || profile.role === 'admin') 
      };
    }
  } catch (err) {
    console.error('Failed to verify profile role:', err);
  }

  return { ...data, is_staff: isAdminEmail };
}



export async function fetchUserProfile() {
  const res = await fetch(`${API_URL}/accounts/profile/`, { headers: getAuthHeaders() }); // 👈 Updated to match your accounts route namespace
  if (!res.ok) throw new Error(`Failed to fetch profile (${res.status})`);
  return res.json();
}

export async function updateUserProfile(updates: {
  full_name?: string;
  password?: string;
  btc_address?: string;
  usdt_trc20?: string;
  usdt_erc20?: string;
  eth_address?: string;
  bnb_address?: string;
}) {
  const res = await fetch(`${API_URL}/accounts/profile/`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(updates),
  });

  if (!res.ok) {
    let message = `Failed to update profile (${res.status})`;
    try {
      const errorData = await res.json();
      message = errorData.error || errorData.detail || JSON.stringify(errorData) || message;
    } catch {
      // Keep fallback message if response isn't JSON
    }
    throw new Error(message);
  }

  return res.json();
}

// --- USER TRANSACTIONS ---

export async function createDeposit(amount: number) {
  const res = await fetch(`${API_URL}/deposit/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ amount }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to process deposit');
  return data;
}

export async function createWithdrawal(amount: number, method: string) {
  const res = await fetch(`${API_URL}/withdraw/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ amount, method }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to submit withdrawal request');
  return data;
}

// --- ADMIN MANAGEMENT ENDPOINTS ---

export async function fetchAdminUsers() {
  const res = await fetch(`${API_URL}/admin/users/`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load user directory');
  const data = await res.json();
  if (data && Array.isArray(data.results)) return data.results;
  return Array.isArray(data) ? data : [];
}

export async function updateAdminUser(userId: number, userData: {
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  is_active?: boolean;
  is_staff?: boolean;
  password?: string; // Optional temporary password
}) {
  const res = await fetch(`${API_URL}/admin/users/${userId}/`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(userData),
  });
  
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update user details');
  }
  return data;
}

export async function toggleUserBlacklist(userId: number, isBlacklisted: boolean) {
  const res = await fetch(`${API_URL}/admin/users/${userId}/`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ is_blacklisted: isBlacklisted })
  });
  if (!res.ok) throw new Error('Failed to update blacklist state');
  return res.json();
}

export async function creditUserAccount(email: string, amount: number) {
  const res = await fetch(`${API_URL}/admin/credit-user/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ email, amount })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to credit user');
  return data;
}

export async function fetchPendingWithdrawals() {
  const res = await fetch(`${API_URL}/admin/withdrawals/pending/`, { 
    headers: getAuthHeaders() 
  });
  
  if (!res.ok) {
    const errorText = await res.text();
    console.error('Pending withdrawals fetch error:', res.status, errorText);
    throw new Error('Failed to load pending withdrawals');
  }

  const data = await res.json();
  if (data && Array.isArray(data.results)) {
    return data.results;
  }
  return Array.isArray(data) ? data : [];
}

export async function processWithdrawalRequest(id: number, action: 'approve' | 'reject') {
  const res = await fetch(`${API_URL}/admin/withdrawals/${id}/process/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ action })
  });
  if (!res.ok) throw new Error('Failed to process withdrawal request');
  return res.json();
}

export async function fetchAdminSettings() {
  const res = await fetch(`${API_URL}/admin/settings/`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load system settings');
  return res.json();
}

export async function updateAdminSettings(settings: { platform_name: string }) {
  const res = await fetch(`${API_URL}/admin/settings/`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(settings),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update system settings');
  return data;
}


export async function fetchUserTransactions() {
  const res = await fetch(`${API_URL}/transactions/`, { 
    headers: getAuthHeaders() 
  });
  
  if (!res.ok) throw new Error('Failed to load transaction history');
  
  const data = await res.json();
  if (data && Array.isArray(data.results)) {
    return data.results;
  }
  return Array.isArray(data) ? data : [];
}



// src/lib/api.ts

export async function updateAdminUserProfile(userId: number, payload: any) {
  const res = await fetch(`${API_URL}/admin/users/${userId}/`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update user profile');
  }
  return data;
}


// src/lib/api.ts

export async function fetchAdminProcessings() {
  const res = await fetch(`${API_URL}/admin/processings/`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to fetch processing gateways');
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function updateAdminProcessing(id: number, payload: any) {
  const res = await fetch(`${API_URL}/admin/processings/${id}/`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update processing gateway');
  return data;
}





// src/lib/api.ts

export async function fetchInvestmentPlans() {
  const res = await fetch(`${API_URL}/admin/investment-plans/`, { 
    headers: getAuthHeaders() 
  });
  if (!res.ok) throw new Error('Failed to load investment plans');
  const data = await res.json();
  return Array.isArray(data) ? data : (data.results || []);
}

export async function saveInvestmentPlan(planData: any) {
  // Check if ID exists and is valid (whether number or string)
  const isEdit = Boolean(planData.id) && planData.id !== 'undefined' && planData.id !== 'null';
  const method = isEdit ? 'PUT' : 'POST';
  const url = isEdit
    ? `${API_URL}/admin/investment-plans/${planData.id}/` 
    : `${API_URL}/admin/investment-plans/`;

  const payload = {
    name: planData.name,
    min_amount: planData.min_amount,
    max_amount: planData.max_amount,
    profit_percent: planData.profit_percent,
    duration_days: planData.duration_days,
    status: planData.status || 'Active'
  };

  const res = await fetch(url, {
    method,
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  
  const data = await res.json();
  if (!res.ok) {
    console.error("Django validation error:", data);
    const errorMessage = typeof data === 'object' ? (data.error || data.detail || JSON.stringify(data)) : 'Failed to save investment plan';
    throw new Error(errorMessage);
  }
  return data;
}

export async function deleteInvestmentPlan(planId: number) {
  const res = await fetch(`${API_URL}/admin/investment-plans/${planId}/`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete investment plan');
  return res.json();
}

export async function fetchExpiringDeposits() {
  const res = await fetch(`${API_URL}/admin/expiring-deposits/`, {
    headers: getAuthHeaders(),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Failed to load expiring deposits (${res.status}): ${text}`);
  }
  const data = text ? JSON.parse(text) : [];
  return Array.isArray(data) ? data : [];
}

export async function createAdminProcessing(payload: any) {
  const res = await fetch(`${API_URL}/admin/processings/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create processing gateway');
  return data;
}


export async function fetchAdminAnalytics() {
  const res = await fetch(`${API_URL}/admin/analytics/`, { 
    headers: getAuthHeaders() 
  });
  if (!res.ok) throw new Error('Failed to load system analytics');
  return res.json();
}


// export async function fetchUserDeposits(userId?: number) {
//   try {
//     const endpoint = userId ? `/admin/deposits/?user_id=${userId}` : `/admin/deposits/`;
    
//     const res = await fetch(`${API_URL}${endpoint}`, {
//       headers: getHeaders(),
//     });

//     if (!res.ok) {
//       console.error(`Failed to load deposits: ${res.status} ${res.statusText}`);
//       return [];
//     }

//     const data = await res.json();
    
//     // Safely return array regardless of pagination or format
//     if (Array.isArray(data)) return data;
//     if (Array.isArray(data.results)) return data.results;
//     if (Array.isArray(data.deposits)) return data.deposits;
//     return [];
//   } catch (err) {
//     console.error('Failed to fetch user deposits:', err);
//     return [];
//   }
// }


export async function submitUserDeposit(data: { 
  gateway: string; 
  amount: string | number; 
  transaction_id: string; 
  plan_id?: number | string; // 👈 Add this so TypeScript allows plan_id through
}) {
  const res = await fetch(`${API_URL}/user/deposits/`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to submit deposit');
  }
  return res.json();
}

export async function fetchUserWithdrawals() {
  const res = await fetch(`${API_URL}/user/withdrawals/`, { headers: getAuthHeaders() });
  return res.json();
}

export async function submitUserWithdrawal(data: { gateway: string; amount: string; wallet_address: string }) {
  const res = await fetch(`${API_URL}/user/withdrawals/`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return res.json();
}






export async function fetchUserDeposits(userId?: number) {
  try {
    const API_URL = 'https://buchi-bck.onrender.com/api';
    const endpoint = userId ? `/admin/deposits/?user_id=${userId}` : `/admin/deposits/`;
    
    const res = await fetch(`${API_URL}${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        'Content-Type': 'application/json'
      }
    });

    // Check if the response failed
    if (!res.ok) {
      const errorText = await res.text(); // Read as text to see the HTML/error
      console.error(`Backend error (${res.status}):`, errorText);
      return [];
    }

    const text = await res.text();
    if (!text) return [];

    // Ensure it's valid JSON before parsing
    const data = JSON.parse(text);
    
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.results)) return data.results;
    if (Array.isArray(data.deposits)) return data.deposits;
    return [];
  } catch (err) {
    console.error('Failed to parse or fetch user deposits:', err);
    return [];
  }
}

/**
 * Process deposit actions (approve / reject)
 */
export async function processDepositAction(depositId: number | string, action: 'approve' | 'reject') {
  try {
    const res = await fetch(`${API_URL}/admin/deposits/`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        deposit_id: depositId,
        action: action,
      }),
    });

    if (!res.ok) {
      throw new Error(`Failed to process deposit action: ${res.statusText}`);
    }

    return await res.json();
  } catch (err) {
    console.error('Error processing deposit action:', err);
    throw err;
  }
}



export async function fetchAllPendingDeposits() {
  try {
    const res = await fetch(`${API_URL}/admin/deposits/?status=PENDING`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        'Content-Type': 'application/json',
      }
    });
    
    if (!res.ok) {
      console.error(`Failed to fetch deposits: ${res.status}`);
      return [];
    }

    const data = await res.json();
    const depositsList = Array.isArray(data) ? data : data.results || data.deposits || [];
    
    // Return only pending deposits client-side to be certain
    return depositsList.filter((dep: any) => dep.status === 'PENDING');
  } catch (err) {
    console.error("Failed to fetch pending deposits:", err);
    return [];
  }
}


export async function investInPlan(data: { plan_id: number; amount: string }) {
  const res = await fetch(`${API_URL}/invest/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to process investment');
  }
  return res.json();
}



export async function deleteAdminUser(userId: number | string) {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  const res = await fetch(
    `${API_URL}/admin/users/${userId}/`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  const data = await res.json().catch(() => ({}));

  if (!res.ok || data.success === false) {
    throw new Error(data.error || data.detail || "Failed to delete user.");
  }

  return data;
}

// export async function fetchUserProfile() {
//   try {
//     const res = await fetch(`${API_URL}/user/stats/`, { // <-- Must match your Django URL!
//       headers: getAuthHeaders(),
//     });
//     if (!res.ok) throw new Error('Failed to fetch user stats');
//     return await res.json();
//   } catch (err) {
//     console.error('Error fetching user stats:', err);
//     return null;
//   }
// }






































import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';

import {
  checkCloudflareSyncHealth,
  clearAdminSessionToken,
  cloudAuth,
  cloudHostelAction,
  cloudInteractionAction,
  cloudKycAction,
  fetchSyncedState,
  getAdminSessionToken,
} from './services/cloudflareSync';
import {
  clearAllStoredState,
  loadStoredState,
  purgeLegacyStorage,
  saveStoredState,
} from './utils/storage';
import { matchesCollegeKeyword, sortHostelsBySubscriptionPriority } from './utils/formatters';
import {
  appendChatMessage,
  containsOffPlatformContact,
  updateThreadOutcome,
} from './utils/chatHelpers';

purgeLegacyStorage();

import Toast from './components/common/Toast';
import RouteErrorBoundary from './components/common/RouteErrorBoundary';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import CompareFloatingBar from './components/layout/CompareFloatingBar';

import HomeView from './views/HomeView';
import ExploreView from './views/ExploreView';
import { OWNER_PAGE_SEO } from './config/ownerOfferConfig';

const RETRY_KEY = 'wmh_chunk_reload_once';

function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      const mod = await importer();
      try {
        window.sessionStorage.removeItem(RETRY_KEY);
      } catch {
        // Ignore private browsing storage restriction
      }
      return mod;
    } catch (err) {
      let alreadyRetried = false;
      try {
        alreadyRetried = window.sessionStorage.getItem(RETRY_KEY) === '1';
        if (!alreadyRetried) window.sessionStorage.setItem(RETRY_KEY, '1');
      } catch {
        alreadyRetried = true;
      }
      if (!alreadyRetried) {
        window.location.reload();
        return new Promise(() => {});
      }
      throw err;
    }
  });
}

const ForOwnersView = lazyWithRetry(() => import('./views/ForOwnersView'));
const StudentDashboardView = lazyWithRetry(() => import('./views/StudentDashboardView'));
const OwnerDashboardView = lazyWithRetry(() => import('./views/OwnerDashboardView'));
const AdminDashboardView = lazyWithRetry(() => import('./views/AdminDashboardView'));

const HostelDetailsModal = lazyWithRetry(() => import('./components/hostels/HostelDetailsModal'));
const CompareModal = lazyWithRetry(() => import('./components/hostels/CompareModal'));
const AuthModal = lazyWithRetry(() => import('./components/modals/AuthModal'));
const FeedbackModal = lazyWithRetry(() => import('./components/modals/FeedbackModal'));
const LegalModal = lazyWithRetry(() => import('./components/modals/LegalModal'));

const HASH_TO_VIEW = {
  '#/': 'home',
  '#/explore': 'explore',
  '#/for-owners': 'for-owners',
  '#/owners': 'for-owners',
  '#/student': 'student-dashboard',
  '#/owner': 'owner-dashboard',
  '#/admin': 'admin-dashboard',
};

const PATH_TO_VIEW = {
  '/': 'home',
  '/explore': 'explore',
  '/for-owners': 'for-owners',
  '/owners': 'for-owners',
  '/student': 'student-dashboard',
  '/owner': 'owner-dashboard',
  '/admin': 'admin-dashboard',
};

const VIEW_TO_HASH = {
  home: '#/',
  explore: '#/explore',
  'for-owners': '#/for-owners',
  'student-dashboard': '#/student',
  'owner-dashboard': '#/owner',
  'admin-dashboard': '#/admin',
};

const DEFAULT_SEO = {
  title: 'WheresMyHostel.com — Verified Student Hostels & PGs Across India',
  description:
    'Find document-verified student hostels and PGs near your college in India. ₹0 fee for students, transparent rent and mess breakdown, and team-assisted admissions at wheresmyhostel.com.',
  ogTitle: 'WheresMyHostel.com — Find Your Hostel, Find Your Home',
  ogDescription:
    '₹0 student fee, Govt ID & PAN checked student hostel & PG discovery platform with team-assisted admissions across India.',
  ogUrl: 'https://wheresmyhostel.com',
};

function upsertMetaTag(attrName, attrValue, content) {
  let tag = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function getInitialViewFromHash() {
  if (window.location.hash) {
    const cleanSlug = window.location.hash
      .trim()
      .split('?')[0]
      .toLowerCase()
      .replace(/^#\/*/, '')
      .replace(/\/+$/, '');
    if (!cleanSlug) return 'home';
    const canonicalHash = `#/${cleanSlug}`;
    if (HASH_TO_VIEW[canonicalHash]) {
      return HASH_TO_VIEW[canonicalHash];
    }
  }
  const normalizedPath =
    window.location.pathname
      .replace(/^\/wheresmyhostel(?=\/|$)/i, '')
      .split('?')[0]
      .toLowerCase()
      .replace(/\/+$/, '') || '/';
  if (
    window.location.pathname.length > 1 &&
    window.location.pathname.endsWith('/') &&
    PATH_TO_VIEW[normalizedPath]
  ) {
    window.history.replaceState(
      null,
      '',
      `${normalizedPath}${window.location.search}${window.location.hash}`
    );
  }
  return PATH_TO_VIEW[normalizedPath] || 'home';
}

export default function App() {
  const [activeView, setActiveView] = useState(getInitialViewFromHash);
  const [selectedHostelId, setSelectedHostelId] = useState(null);
  const [pendingHostelId, setPendingHostelId] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialRole, setAuthInitialRole] = useState('student');
  const [authInitialMode, setAuthInitialMode] = useState('login');
  const [authContextMessage, setAuthContextMessage] = useState('');
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [isCloudSync, setIsCloudSync] = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4200);
  }, []);

  const [currentUser, setCurrentUser] = useState(() => {
    const stored = loadStoredState('currentUser', null);
    if (stored?.role === 'admin') {
      return null;
    }
    return stored;
  });
  const [users, setUsers] = useState(() => loadStoredState('users', []));
  const [hostels, setHostels] = useState(() => loadStoredState('hostels', []));
  const [enquiries, setEnquiries] = useState(() => loadStoredState('enquiries', []));
  const [reviews, setReviews] = useState(() => loadStoredState('reviews', []));
  const [feedbacks, setFeedbacks] = useState(() => loadStoredState('feedbacks', []));
  const [contactMessages, setContactMessages] = useState(() =>
    loadStoredState('contactMessages', [])
  );
  const [auditLogs, setAuditLogs] = useState(() => loadStoredState('auditLogs', []));

  // Search & Filter State
  const [quickQuery, setQuickQuery] = useState('');
  const [searchState, setSearchState] = useState('');
  const [searchDistrict, setSearchDistrict] = useState('');
  const [searchCity, setSearchCity] = useState('');
  const [searchPincode, setSearchPincode] = useState('');
  const [searchCollege, setSearchCollege] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterMessPlan, setFilterMessPlan] = useState('All');
  const [maxBudget, setMaxBudget] = useState(25000);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [filterSharing, setFilterSharing] = useState('All');
  const [filterFacilities, setFilterFacilities] = useState([]);
  const [sortBy, setSortBy] = useState('featured');
  const [exploreMode, setExploreMode] = useState('grid');
  const [compareIds, setCompareIds] = useState([]);

  const navigateTo = (view) => {
    setActiveView(view);
    const nextHash = VIEW_TO_HASH[view] || '#/';
    const isGithubSubpath = window.location.pathname.toLowerCase().startsWith('/wheresmyhostel');
    if (!isGithubSubpath && window.location.pathname !== '/') {
      window.history.replaceState(null, '', `/${nextHash}`);
    } else if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onUrlChange = () => setActiveView(getInitialViewFromHash());
    window.addEventListener('hashchange', onUrlChange);
    window.addEventListener('popstate', onUrlChange);
    return () => {
      window.removeEventListener('hashchange', onUrlChange);
      window.removeEventListener('popstate', onUrlChange);
    };
  }, []);

  useEffect(() => {
    const seo = activeView === 'for-owners' ? OWNER_PAGE_SEO : DEFAULT_SEO;
    document.title = seo.title;
    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('property', 'og:title', seo.ogTitle);
    upsertMetaTag('property', 'og:description', seo.ogDescription);
    upsertMetaTag('property', 'og:url', seo.ogUrl);
    upsertMetaTag('property', 'og:type', 'website');
    upsertMetaTag('property', 'og:site_name', 'WheresMyHostel.com');
  }, [activeView]);

  // Detect Cloudflare Pages Functions + D1 backend on startup
  useEffect(() => {
    let active = true;
    checkCloudflareSyncHealth().then((healthy) => {
      if (active) setIsCloudSync(healthy);
    });
    return () => {
      active = false;
    };
  }, []);

  const currentUserId = currentUser?.id || '';
  const currentUserRole = currentUser?.role || '';

  // Pull live state from Cloudflare D1 when cloud sync is active
  useEffect(() => {
    if (!isCloudSync) return;
    let active = true;
    const scope =
      currentUserRole === 'admin' && getAdminSessionToken() ? 'admin' : 'public';

    fetchSyncedState({ scope, userId: currentUserRole === 'admin' ? '' : currentUserId })
      .then((data) => {
        if (!active || !data?.ok) return;
        setHostels(data.hostels || []);
        setReviews(data.reviews || []);

        if (scope === 'admin') {
          setUsers(data.users || []);
          setEnquiries(data.enquiries || []);
          setFeedbacks(data.feedbacks || []);
          setContactMessages(data.contactMessages || []);
          setAuditLogs(data.auditLogs || []);
        } else if (currentUserId && currentUserRole !== 'admin') {
          setEnquiries(data.enquiries || []);
          if (data.currentUser) {
            setCurrentUser(data.currentUser);
          }
        }
      })
      .catch((err) => {
        if (scope === 'admin' && String(err.message || '').toLowerCase().includes('admin')) {
          clearAdminSessionToken();
          setCurrentUser(null);
          showToast('Admin session expired. Please sign in again.', 'error');
        } else {
          console.warn('Cloudflare state sync failed; continuing with local state.', err);
        }
      });

    return () => {
      active = false;
    };
  }, [isCloudSync, currentUserId, currentUserRole, showToast]);

  // Auto-sync live website chat & queries every 15s when Student, PG Owner, or Admin views queries
  useEffect(() => {
    if (!isCloudSync || !currentUserId) return;
    const isQueryScreen =
      Boolean(selectedHostelId) ||
      ['student-dashboard', 'owner-dashboard', 'admin-dashboard'].includes(activeView);
    if (!isQueryScreen) return;

    const timer = window.setInterval(() => {
      const scope =
        currentUserRole === 'admin' && getAdminSessionToken() ? 'admin' : 'public';
      fetchSyncedState({ scope, userId: currentUserRole === 'admin' ? '' : currentUserId })
        .then((data) => {
          if (!data?.ok) return;
          if (Array.isArray(data.enquiries)) setEnquiries(data.enquiries);
          if (scope === 'admin') {
            if (Array.isArray(data.hostels)) setHostels(data.hostels);
            if (Array.isArray(data.users)) setUsers(data.users);
            if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
          }
        })
        .catch(() => {});
    }, 15000);

    return () => window.clearInterval(timer);
  }, [isCloudSync, currentUserId, currentUserRole, activeView, selectedHostelId]);

  // Persist current session (non-admin only) and local browser mode state
  useEffect(() => {
    if (currentUser?.role === 'admin') {
      saveStoredState('currentUser', null);
    } else {
      saveStoredState('currentUser', currentUser);
    }
  }, [currentUser]);
  useEffect(() => {
    if (!isCloudSync) saveStoredState('users', users);
  }, [isCloudSync, users]);
  useEffect(() => {
    if (!isCloudSync) saveStoredState('hostels', hostels);
  }, [isCloudSync, hostels]);
  useEffect(() => {
    if (!isCloudSync) saveStoredState('enquiries', enquiries);
  }, [isCloudSync, enquiries]);
  useEffect(() => {
    if (!isCloudSync) saveStoredState('reviews', reviews);
  }, [isCloudSync, reviews]);
  useEffect(() => {
    if (!isCloudSync) saveStoredState('feedbacks', feedbacks);
  }, [isCloudSync, feedbacks]);
  useEffect(() => {
    if (!isCloudSync) saveStoredState('contactMessages', contactMessages);
  }, [isCloudSync, contactMessages]);
  useEffect(() => {
    if (!isCloudSync) saveStoredState('auditLogs', auditLogs);
  }, [isCloudSync, auditLogs]);

  const approvedHostels = useMemo(
    () =>
      sortHostelsBySubscriptionPriority(
        hostels.filter((h) => h.verificationStatus === 'Verified')
      ),
    [hostels]
  );

  const filteredHostels = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const pinQ = searchPincode.replace(/\D/g, '');
    let list = approvedHostels.filter((h) => {
      const matchQuick =
        !q ||
        matchesCollegeKeyword(h, q) ||
        (h.pincode || '').includes(q);
      const matchState =
        !searchState.trim() ||
        h.state.toLowerCase().includes(searchState.trim().toLowerCase());
      const matchDistrict =
        !searchDistrict.trim() ||
        (h.district || '').toLowerCase().includes(searchDistrict.trim().toLowerCase()) ||
        h.address.toLowerCase().includes(searchDistrict.trim().toLowerCase());
      const matchCity =
        !searchCity.trim() ||
        h.city.toLowerCase().includes(searchCity.trim().toLowerCase()) ||
        h.address.toLowerCase().includes(searchCity.trim().toLowerCase());
      const matchPincode =
        !pinQ ||
        String(h.pincode || '').startsWith(pinQ) ||
        String(h.address || '').includes(pinQ);
      const matchCollege = matchesCollegeKeyword(h, searchCollege);
      const matchType = filterType === 'All' || h.type === filterType;
      const matchMessPlan =
        filterMessPlan === 'All' ||
        (h.messPlanType || 'Room + Food Included') === filterMessPlan;
      const matchBudget = h.monthlyRent <= maxBudget;
      const matchSeats = !onlyAvailable || h.availableSeats > 0;
      const matchSharing =
        filterSharing === 'All' || (h.sharingTypes && h.sharingTypes.includes(filterSharing));
      const matchFacilities =
        filterFacilities.length === 0 ||
        filterFacilities.every((f) => h.facilities && h.facilities.includes(f));

      return (
        matchQuick &&
        matchState &&
        matchDistrict &&
        matchCity &&
        matchPincode &&
        matchCollege &&
        matchType &&
        matchMessPlan &&
        matchBudget &&
        matchSeats &&
        matchSharing &&
        matchFacilities
      );
    });

    if (sortBy === 'rent-asc') {
      list = [...list].sort((a, b) => a.monthlyRent - b.monthlyRent);
    } else if (sortBy === 'distance-asc') {
      list = [...list].sort((a, b) => a.distanceKm - b.distanceKm);
    } else if (sortBy === 'rating-desc') {
      list = [...list].sort((a, b) => b.rating - a.rating);
    } else {
      list = sortHostelsBySubscriptionPriority(list, searchCollege);
    }
    return list;
  }, [
    approvedHostels,
    quickQuery,
    searchState,
    searchDistrict,
    searchCity,
    searchPincode,
    searchCollege,
    filterType,
    filterMessPlan,
    maxBudget,
    onlyAvailable,
    filterSharing,
    filterFacilities,
    sortBy,
  ]);

  const selectedHostel = useMemo(
    () => hostels.find((h) => h.id === selectedHostelId) || null,
    [hostels, selectedHostelId]
  );

  const compareHostels = useMemo(
    () => hostels.filter((h) => compareIds.includes(h.id)),
    [hostels, compareIds]
  );

  const handleToggleFavorite = async (hostelId) => {
    if (!currentUser) {
      setAuthInitialRole('student');
      setAuthModalOpen(true);
      showToast('Please sign in as a Student to save favourite hostels.', 'info');
      return;
    }
    if (currentUser.role !== 'student') {
      showToast('Switch to a Student account to save favourites.', 'info');
      return;
    }
    const existing = currentUser.favorites || [];
    const updatedFavs = existing.includes(hostelId)
      ? existing.filter((id) => id !== hostelId)
      : [...existing, hostelId];
    const updatedUser = { ...currentUser, favorites: updatedFavs };
    setCurrentUser(updatedUser);
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? updatedUser : u)));

    if (isCloudSync) {
      try {
        await cloudAuth({
          action: 'update-favorites',
          userId: currentUser.id,
          favorites: updatedFavs,
        });
      } catch (err) {
        showToast(err.message || 'Could not sync favourites to cloud.', 'error');
        return;
      }
    }

    showToast(
      existing.includes(hostelId) ? 'Removed from Saved Favourites' : 'Saved to Favourites!'
    );
  };

  const handleToggleCompare = (hostelId) => {
    setCompareIds((prev) => {
      if (prev.includes(hostelId)) return prev.filter((id) => id !== hostelId);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 hostels side-by-side.', 'info');
        return prev;
      }
      return [...prev, hostelId];
    });
  };

  const handleLogout = () => {
    const wasAdmin = currentUser?.role === 'admin';
    clearAdminSessionToken();
    setCurrentUser(null);
    if (wasAdmin && isCloudSync) {
      setUsers([]);
      setFeedbacks([]);
      setContactMessages([]);
      setAuditLogs([]);
      setEnquiries([]);
    }
    navigateTo(wasAdmin ? 'admin-dashboard' : 'home');
    showToast(wasAdmin ? 'Admin Portal locked. Sign in with email & passkey.' : 'Logged out securely.');
  };

  const handleAdminDeleteUsers = async (userIds) => {
    const cleanIds = (userIds || []).filter((uid) => {
      const target = users.find((u) => u.id === uid);
      return target && target.role !== 'admin';
    });
    if (cleanIds.length === 0) return;

    if (isCloudSync) {
      await cloudAuth({
        action: 'admin-delete-users',
        userIds: cleanIds,
        adminName: currentUser?.name || 'WheresMyHostel Admin',
      });
    }

    const idSet = new Set(cleanIds);
    setEnquiries((prev) => prev.filter((e) => !idSet.has(e.studentId) && !idSet.has(e.ownerId)));
    setHostels((prev) => prev.filter((h) => !idSet.has(h.ownerId)));
    setUsers((prev) => prev.filter((u) => !idSet.has(u.id)));
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        action: `Admin deleted ${cleanIds.length} account ID(s): ${cleanIds.join(', ')}`,
        admin: currentUser?.name || 'WheresMyHostel Admin',
        timestamp: new Date().toLocaleString(),
      },
      ...prev,
    ]);
    showToast(`Deleted ${cleanIds.length} selected account ID(s).`);
  };

  const handleAdminDeleteHostels = async (hostelIds) => {
    const cleanIds = (hostelIds || []).filter(Boolean);
    if (cleanIds.length === 0) return;

    if (isCloudSync) {
      await cloudHostelAction({
        action: 'delete-many',
        hostelIds: cleanIds,
        adminName: currentUser?.name || 'WheresMyHostel Admin',
      });
    }

    const idSet = new Set(cleanIds);
    setEnquiries((prev) => prev.filter((e) => !idSet.has(e.hostelId)));
    setReviews((prev) => prev.filter((r) => !idSet.has(r.hostelId)));
    setHostels((prev) => prev.filter((h) => !idSet.has(h.id)));
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        action: `Admin deleted ${cleanIds.length} hostel/PG listing(s): ${cleanIds.join(', ')}`,
        admin: currentUser?.name || 'WheresMyHostel Admin',
        timestamp: new Date().toLocaleString(),
      },
      ...prev,
    ]);
    showToast(`Deleted ${cleanIds.length} selected PG / Hostel listing(s).`);
  };

  const handleAdminClearDemo = async () => {
    if (isCloudSync) {
      await cloudAuth({
        action: 'admin-clear-demo',
        adminName: currentUser?.name || 'WheresMyHostel Admin',
      });
    }

    const isDemo = (id) => String(id || '').startsWith('demo-');
    setEnquiries((prev) =>
      prev.filter((e) => !isDemo(e.id) && !isDemo(e.hostelId) && !isDemo(e.studentId) && !isDemo(e.ownerId))
    );
    setReviews((prev) => prev.filter((r) => !isDemo(r.id) && !isDemo(r.hostelId)));
    setHostels((prev) => prev.filter((h) => !isDemo(h.id)));
    setUsers((prev) => prev.filter((u) => !isDemo(u.id)));
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        action: 'Deleted all Demo PGs, Demo Student/Owner IDs, and demo reviews/enquiries.',
        admin: currentUser?.name || 'WheresMyHostel Admin',
        timestamp: new Date().toLocaleString(),
      },
      ...prev,
    ]);
    showToast('All Demo PG listings & Demo IDs deleted cleanly!');
  };

  const handleSubmitEnquiry = async (enquiryPayload) => {
    if (containsOffPlatformContact(enquiryPayload?.message)) {
      throw new Error(
        'Please keep all queries inside WheresMyHostel.com — phone numbers, emails, and external links are blocked inside query notes.'
      );
    }
    const newEnquiry = {
      id: `enq-${Date.now()}`,
      ...enquiryPayload,
      status: 'Pending',
      ownerReply: '',
      createdAt: new Date().toISOString().split('T')[0],
    };
    setEnquiries((prev) => [newEnquiry, ...prev]);

    if (isCloudSync) {
      try {
        await cloudInteractionAction({ type: 'enquiry-create', enquiry: newEnquiry });
      } catch (err) {
        showToast(err.message || 'Failed to sync enquiry.', 'error');
        return;
      }
    }

    showToast('Query sent through WheresMyHostel.com! You can now chat on the website below.');
  };

  const handleRefreshUserQueries = async () => {
    if (!isCloudSync || !currentUser?.id) return;
    if (currentUser.role === 'admin') {
      await handleRefreshAdminState(true);
      return;
    }
    const data = await fetchSyncedState({ scope: 'public', userId: currentUser.id });
    if (data?.ok && Array.isArray(data.enquiries)) {
      setEnquiries(data.enquiries);
    }
  };

  const handleSendQueryChat = async (enquiryId, text) => {
    if (!currentUser) {
      throw new Error('Please sign in to chat on WheresMyHostel.com.');
    }
    const cleanText = String(text || '').trim();
    if (!cleanText) return;

    if (currentUser.role !== 'admin' && containsOffPlatformContact(cleanText)) {
      throw new Error(
        'All PG & Student chat stays on WheresMyHostel.com only. Phone numbers, emails, and WhatsApp links are blocked.'
      );
    }

    const target = enquiries.find((e) => e.id === enquiryId);
    if (!target) {
      throw new Error('Query record not found.');
    }

    let nextOwnerReply = appendChatMessage(target, {
      senderRole: currentUser.role,
      senderName: currentUser.name,
      text: cleanText,
    });
    let nextStatus = target.status || 'Pending';
    if (nextStatus === 'Pending' && currentUser.role === 'owner') nextStatus = 'PG Replied';
    if (nextStatus === 'Pending' && currentUser.role === 'admin') nextStatus = 'Team Contacted';

    if (isCloudSync) {
      const res = await cloudInteractionAction({
        type: 'enquiry-chat',
        enquiryId,
        senderRole: currentUser.role,
        senderName: currentUser.name,
        userId: currentUser.id,
        text: cleanText,
        adminName: currentUser.role === 'admin' ? currentUser.name : undefined,
      });
      if (res?.ownerReply) nextOwnerReply = res.ownerReply;
      if (res?.status) nextStatus = res.status;
    }

    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === enquiryId ? { ...e, status: nextStatus, ownerReply: nextOwnerReply } : e
      )
    );
    if (currentUser.role === 'admin') {
      setAuditLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          action: `Team replied in query chat (${enquiryId}): ${cleanText.slice(0, 140)}`,
          admin: currentUser.name || 'WheresMyHostel Admin',
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
  };

  const handleRefreshAdminState = async (silent = false) => {
    if (!isCloudSync || currentUser?.role !== 'admin' || !getAdminSessionToken()) return;
    const data = await fetchSyncedState({ scope: 'admin', userId: '' });
    if (data?.ok) {
      setHostels(data.hostels || []);
      setReviews(data.reviews || []);
      setUsers(data.users || []);
      setEnquiries(data.enquiries || []);
      setFeedbacks(data.feedbacks || []);
      setContactMessages(data.contactMessages || []);
      setAuditLogs(data.auditLogs || []);
      if (!silent) {
        showToast(`Synced ${data.enquiries?.length || 0} live student queries from server.`);
      }
    }
  };

  const handleUpdateStudentQuery = async (enquiryId, status, outcomeNote) => {
    const nextStatus = status || 'Pending';
    const nextOutcome = String(outcomeNote || '').trim();
    const target = enquiries.find((e) => e.id === enquiryId);
    let nextOwnerReply = updateThreadOutcome(target || { ownerReply: '' }, nextOutcome);

    if (isCloudSync) {
      const res = await cloudInteractionAction({
        type: 'enquiry-reply',
        enquiryId,
        status: nextStatus,
        ownerReply: nextOutcome,
        updatedByAdmin: true,
        adminName: currentUser?.name || 'WheresMyHostel Admin',
      });
      if (res?.ownerReply) nextOwnerReply = res.ownerReply;
    }

    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === enquiryId ? { ...e, status: nextStatus, ownerReply: nextOwnerReply } : e
      )
    );
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        action: `Updated student query (${enquiryId}) -> [${nextStatus}]${nextOutcome ? `: ${nextOutcome}` : ''}`,
        admin: currentUser?.name || 'WheresMyHostel Admin',
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
    showToast(`Saved query status "${nextStatus}" & student outcome!`);
  };

  const handleSubmitReview = async (hostelId, rating, comment) => {
    const target = hostels.find((h) => h.id === hostelId);
    const prevCount = Number(target?.reviewCount) || 0;
    const prevRating = Number(target?.rating) || 5;
    const nextReviewCount = prevCount + 1;
    const nextRating = Number(
      ((prevRating * prevCount + Number(rating)) / nextReviewCount).toFixed(1)
    );

    const newRev = {
      id: `rev-${Date.now()}`,
      hostelId,
      studentName: currentUser?.name || 'Verified Student',
      college: currentUser?.college || 'Student',
      rating: Number(rating),
      comment,
      date: new Date().toISOString().split('T')[0],
    };

    setReviews((prev) => [newRev, ...prev]);
    setHostels((prev) =>
      prev.map((h) =>
        h.id === hostelId ? { ...h, reviewCount: nextReviewCount, rating: nextRating } : h
      )
    );

    if (isCloudSync) {
      try {
        await cloudInteractionAction({
          type: 'review-create',
          review: newRev,
          nextRating,
          nextReviewCount,
        });
      } catch (err) {
        showToast(err.message || 'Failed to sync review.', 'error');
        return;
      }
    }

    showToast('Thank you! Your review is now live.');
  };

  const handleFeedbackSubmit = async (fbData) => {
    const record = {
      id: `fb-${Date.now()}`,
      ...fbData,
      status: 'New',
      createdAt: new Date().toISOString().split('T')[0],
    };
    setFeedbacks((prev) => [record, ...prev]);

    if (isCloudSync) {
      try {
        await cloudInteractionAction({ type: 'feedback-create', feedback: record });
      } catch (err) {
        showToast(err.message || 'Failed to submit feedback.', 'error');
      }
    }
  };

  const handleContactSubmit = async (contactData) => {
    const record = {
      id: `msg-${Date.now()}`,
      ...contactData,
      status: 'New',
      createdAt: new Date().toISOString().split('T')[0],
    };
    setContactMessages((prev) => [record, ...prev]);

    if (isCloudSync) {
      try {
        await cloudInteractionAction({ type: 'contact-create', contact: record });
      } catch (err) {
        showToast(err.message || 'Failed to send message.', 'error');
        return;
      }
    }

    showToast('Message received! Our helpdesk team will respond shortly.');
  };

  const handleOwnerApplicationSubmit = async (applicationData) => {
    const record = {
      id: `msg-${Date.now()}`,
      ...applicationData,
      status: 'Owner Application',
      createdAt: new Date().toISOString().split('T')[0],
    };
    setContactMessages((prev) => [record, ...prev]);

    if (isCloudSync) {
      try {
        await cloudInteractionAction({ type: 'contact-create', contact: record });
      } catch (err) {
        console.warn('Cloud sync failed for owner application record.', err);
      }
    }
  };

  const handleUpdateProfile = async ({ name, phone, college }) => {
    if (!currentUser) return;
    let updatedUser = {
      ...currentUser,
      name,
      phone,
      whatsapp: phone,
      college,
    };

    if (isCloudSync) {
      try {
        const res = await cloudAuth({
          action: 'update-profile',
          userId: currentUser.id,
          name,
          phone,
          college,
        });
        if (res?.user) updatedUser = res.user;
      } catch (err) {
        showToast(err.message || 'Failed to update profile.', 'error');
        return;
      }
    }

    setCurrentUser(updatedUser);
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? updatedUser : u)));
    if (currentUser.role === 'owner') {
      setHostels((prev) =>
        prev.map((h) =>
          h.ownerId === currentUser.id
            ? { ...h, ownerName: name, phone, whatsapp: phone.replace(/\D/g, '') }
            : h
        )
      );
    }
    showToast('Profile corrections saved per DPDP Right to Correction.');
  };

  const handleWithdrawKyc = async () => {
    if (!currentUser || currentUser.role !== 'owner') return;
    let updatedOwner;

    if (isCloudSync) {
      try {
        const res = await cloudKycAction({
          action: 'withdraw',
          ownerId: currentUser.id,
        });
        updatedOwner = res?.user;
      } catch (err) {
        showToast(err.message || 'Failed to withdraw KYC consent.', 'error');
        return;
      }
    } else {
      updatedOwner = {
        ...currentUser,
        verificationStatus: 'Pending',
        adminFeedback: 'KYC consent withdrawn by owner.',
        documents: {
          ...currentUser.documents,
          ownerPhotoDataUrl: '',
          ownerPhotoName: '[WITHDRAWN BY OWNER - DPDP ACT]',
          residencePdfDataUrl: '',
          residencePdfName: '[WITHDRAWN BY OWNER - DPDP ACT]',
          idPdfDataUrl: '',
          idPdfName: '[WITHDRAWN BY OWNER - DPDP ACT]',
          managerAuthDataUrl: '',
          consentGiven: false,
        },
      };
      setAuditLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          action: `Owner (${currentUser.id}) withdrew KYC consent and erased raw KYC documents (DPDP Act).`,
          admin: 'DPDP Automated Compliance',
          timestamp: new Date().toLocaleString(),
        },
        ...prev,
      ]);
    }

    if (updatedOwner) {
      setCurrentUser(updatedOwner);
      setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? updatedOwner : u)));
    }
    setHostels((prev) =>
      prev.map((h) =>
        h.ownerId === currentUser.id ? { ...h, verificationStatus: 'Pending' } : h
      )
    );
    showToast('KYC consent withdrawn & uploaded documents permanently purged.');
  };

  const handleEraseAccount = async () => {
    if (!currentUser) return;
    const targetId = currentUser.id;

    if (isCloudSync) {
      try {
        await cloudAuth({ action: 'erase-account', userId: targetId });
      } catch (err) {
        showToast(err.message || 'Failed to erase account.', 'error');
        return;
      }
    } else {
      setAuditLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          action: `User-initiated DPDP Act Right to Erasure completed for account (${targetId}).`,
          admin: 'DPDP Automated Compliance',
          timestamp: new Date().toLocaleString(),
        },
        ...prev,
      ]);
    }

    // Retain student/owner queries & chat history permanently so Admin can inspect any query anytime
    setEnquiries((prev) =>
      prev.map((e) =>
        e.studentId === targetId ? { ...e, studentPhone: 'Retained (Account Erased)' } : e
      )
    );
    setHostels((prev) => prev.filter((h) => h.ownerId !== targetId));
    setUsers((prev) => prev.filter((u) => u.id !== targetId));
    setCurrentUser(null);
    navigateTo('home');
    showToast('Your account, consent, and personal data have been permanently erased.');
  };

  const handleResetFilters = () => {
    setQuickQuery('');
    setSearchState('');
    setSearchDistrict('');
    setSearchCity('');
    setSearchPincode('');
    setSearchCollege('');
    setFilterType('All');
    setFilterMessPlan('All');
    setMaxBudget(25000);
    setOnlyAvailable(false);
    setFilterSharing('All');
    setFilterFacilities([]);
  };

  const handleClearAllLocalData = () => {
    clearAllStoredState();
    setCurrentUser(null);
    setUsers([]);
    setHostels([]);
    setEnquiries([]);
    setReviews([]);
    setFeedbacks([]);
    setContactMessages([]);
    setAuditLogs([]);
    setCompareIds([]);
    handleResetFilters();
    navigateTo('home');
    showToast('All local browser data deleted. Platform reset to a fresh empty state.');
  };

  const openAuthModal = (role = 'student', mode = 'login', contextMsg = '') => {
    setAuthInitialRole(role);
    setAuthInitialMode(mode);
    setAuthContextMessage(contextMsg);
    setAuthModalOpen(true);
  };

  const handleOpenHostel = (hostelId) => {
    if (!currentUser) {
      const target = hostels.find((h) => h.id === hostelId);
      setPendingHostelId(hostelId);
      openAuthModal(
        'student',
        'login',
        `Sign in (or register free in 20 seconds) to unlock complete room details, exact address, mess/electricity charges & admission support for "${target?.name || 'this PG'}".`
      );
      showToast('Please sign in to see full details of this PG.', 'info');
      return;
    }
    setSelectedHostelId(hostelId);
  };

  const openOwnerSignup = () => {
    setPendingHostelId(null);
    if (currentUser?.role === 'owner') {
      navigateTo('owner-dashboard');
    } else {
      openAuthModal('owner', 'signup');
    }
  };

  const studentEnquiriesCount = currentUser
    ? enquiries.filter((e) => e.studentId === currentUser.id).length
    : 0;

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans flex flex-col">
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <Navbar
        activeView={activeView}
        onNavigate={navigateTo}
        currentUser={currentUser}
        enquiriesCount={studentEnquiriesCount}
        onOpenAuth={(role) => {
          setPendingHostelId(null);
          openAuthModal(role, 'login');
        }}
        onOpenFeedback={() => setFeedbackModalOpen(true)}
        onLogout={handleLogout}
        quickQuery={searchCollege}
        onQuickSearch={(val) => {
          setSearchCollege(val);
          if (quickQuery) setQuickQuery('');
        }}
      />

      <main className="flex-1">
        <RouteErrorBoundary onResetHome={() => navigateTo('home')}>
          <Suspense
            fallback={
              <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm font-semibold text-slate-600">
                Loading page...
              </div>
            }
          >
          {activeView === 'home' && (
          <HomeView
            approvedHostels={approvedHostels}
            reviews={reviews}
            searchState={searchState}
            setSearchState={setSearchState}
            searchDistrict={searchDistrict}
            setSearchDistrict={setSearchDistrict}
            searchCity={searchCity}
            setSearchCity={setSearchCity}
            searchPincode={searchPincode}
            setSearchPincode={setSearchPincode}
            searchCollege={searchCollege}
            setSearchCollege={setSearchCollege}
            filterType={filterType}
            setFilterType={setFilterType}
            maxBudget={maxBudget}
            setMaxBudget={setMaxBudget}
            onSearchSubmit={() => navigateTo('explore')}
            onSelectCity={(city, district, state, collegeKeyword = '') => {
              setSearchCity(city);
              setSearchDistrict(district);
              setSearchState(state);
              if (collegeKeyword) setSearchCollege(collegeKeyword);
              navigateTo('explore');
            }}
            onOpenHostel={handleOpenHostel}
            currentUser={currentUser}
            onToggleFavorite={handleToggleFavorite}
            compareIds={compareIds}
            onToggleCompare={handleToggleCompare}
            onSubmitContact={handleContactSubmit}
            onOpenLegal={() => setLegalModalOpen(true)}
          />
        )}

        {activeView === 'for-owners' && (
          <ForOwnersView
            showToast={showToast}
            onSubmitOwnerApplication={handleOwnerApplicationSubmit}
            onOpenOwnerPortal={openOwnerSignup}
            onOpenLegal={() => setLegalModalOpen(true)}
          />
        )}

        {activeView === 'explore' && (
          <ExploreView
            hostels={filteredHostels}
            allApprovedCount={approvedHostels.length}
            searchState={searchState}
            setSearchState={setSearchState}
            searchDistrict={searchDistrict}
            setSearchDistrict={setSearchDistrict}
            searchCity={searchCity}
            setSearchCity={setSearchCity}
            searchPincode={searchPincode}
            setSearchPincode={setSearchPincode}
            searchCollege={searchCollege}
            setSearchCollege={setSearchCollege}
            filterType={filterType}
            setFilterType={setFilterType}
            filterMessPlan={filterMessPlan}
            setFilterMessPlan={setFilterMessPlan}
            maxBudget={maxBudget}
            setMaxBudget={setMaxBudget}
            onlyAvailable={onlyAvailable}
            setOnlyAvailable={setOnlyAvailable}
            filterSharing={filterSharing}
            setFilterSharing={setFilterSharing}
            filterFacilities={filterFacilities}
            setFilterFacilities={setFilterFacilities}
            sortBy={sortBy}
            setSortBy={setSortBy}
            exploreMode={exploreMode}
            setExploreMode={setExploreMode}
            onOpenHostel={handleOpenHostel}
            currentUser={currentUser}
            onToggleFavorite={handleToggleFavorite}
            compareIds={compareIds}
            onToggleCompare={handleToggleCompare}
            onResetFilters={handleResetFilters}
          />
        )}

        {activeView === 'owner-dashboard' && (
          <OwnerDashboardView
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            setUsers={setUsers}
            hostels={hostels}
            setHostels={setHostels}
            enquiries={enquiries}
            setEnquiries={setEnquiries}
            reviews={reviews}
            showToast={showToast}
            onOpenAuth={() => {
              setPendingHostelId(null);
              openAuthModal('owner', 'login');
            }}
            isCloudSync={isCloudSync}
            onUpdateProfile={handleUpdateProfile}
            onWithdrawKyc={handleWithdrawKyc}
            onEraseAccount={handleEraseAccount}
            onSubmitGrievance={handleContactSubmit}
            onSubmitOwnerApplication={handleOwnerApplicationSubmit}
            onOpenLegal={() => setLegalModalOpen(true)}
            onSendQueryChat={handleSendQueryChat}
            onRefreshQueries={handleRefreshUserQueries}
          />
        )}

        {activeView === 'student-dashboard' && (
          <StudentDashboardView
            currentUser={currentUser}
            hostels={approvedHostels}
            enquiries={enquiries}
            onToggleFavorite={handleToggleFavorite}
            onOpenHostel={handleOpenHostel}
            onExplore={() => navigateTo('explore')}
            onOpenAuth={() => {
              setPendingHostelId(null);
              openAuthModal('student', 'login');
            }}
            compareIds={compareIds}
            onToggleCompare={handleToggleCompare}
            onUpdateProfile={handleUpdateProfile}
            onEraseAccount={handleEraseAccount}
            onSubmitGrievance={handleContactSubmit}
            onOpenLegal={() => setLegalModalOpen(true)}
            showToast={showToast}
            onSendQueryChat={handleSendQueryChat}
            onRefreshQueries={handleRefreshUserQueries}
          />
        )}

        {activeView === 'admin-dashboard' && (
          <AdminDashboardView
            currentUser={currentUser}
            users={users}
            setUsers={setUsers}
            hostels={hostels}
            setHostels={setHostels}
            enquiries={enquiries}
            feedbacks={feedbacks}
            setFeedbacks={setFeedbacks}
            contactMessages={contactMessages}
            setContactMessages={setContactMessages}
            auditLogs={auditLogs}
            setAuditLogs={setAuditLogs}
            showToast={showToast}
            onOpenAuth={() => {
              setPendingHostelId(null);
              openAuthModal('admin', 'login');
            }}
            isCloudSync={isCloudSync}
            onClearAllLocalData={handleClearAllLocalData}
            onAdminLogin={(adminUser) => {
              setUsers((prev) => [adminUser, ...prev.filter((u) => u.id !== adminUser.id)]);
              setCurrentUser(adminUser);
              showToast(`Welcome back, ${adminUser.name}!`);
            }}
            onLogout={handleLogout}
            onDeleteUsers={handleAdminDeleteUsers}
            onDeleteHostels={handleAdminDeleteHostels}
            onClearDemo={handleAdminClearDemo}
            onRefreshState={handleRefreshAdminState}
            onUpdateStudentQuery={handleUpdateStudentQuery}
            onSendQueryChat={handleSendQueryChat}
          />
        )}
          </Suspense>
        </RouteErrorBoundary>
      </main>

      <CompareFloatingBar
        count={compareIds.length}
        onOpenCompare={() => setCompareModalOpen(true)}
        onClear={() => setCompareIds([])}
      />

      <Suspense fallback={null}>
        {selectedHostel && (
        <HostelDetailsModal
          hostel={selectedHostel}
          reviews={reviews.filter((r) => r.hostelId === selectedHostel.id)}
          enquiries={enquiries}
          currentUser={currentUser}
          isFavorite={(currentUser?.favorites || []).includes(selectedHostel.id)}
          onToggleFavorite={() => handleToggleFavorite(selectedHostel.id)}
          onClose={() => setSelectedHostelId(null)}
          onSubmitEnquiry={handleSubmitEnquiry}
          onSubmitReview={handleSubmitReview}
          onSendQueryChat={handleSendQueryChat}
          onRefreshQueries={handleRefreshUserQueries}
          onRequireAuth={() => {
            setPendingHostelId(selectedHostel.id);
            setSelectedHostelId(null);
            openAuthModal(
              'student',
              'login',
              `Sign in (or register free in 20 seconds) to unlock complete room details, exact address & admission assistance for "${selectedHostel.name}".`
            );
          }}
          showToast={showToast}
        />
      )}

      {compareModalOpen && (
        <CompareModal
          hostels={compareHostels}
          onClose={() => setCompareModalOpen(false)}
          onRemove={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
          onSelectHostel={(id) => {
            setCompareModalOpen(false);
            handleOpenHostel(id);
          }}
        />
      )}

      {authModalOpen && (
        <AuthModal
          initialRole={authInitialRole}
          initialMode={authInitialMode}
          contextMessage={authContextMessage}
          users={users}
          setUsers={setUsers}
          onSuccess={(user) => {
            setCurrentUser(user);
            setAuthModalOpen(false);
            setAuthContextMessage('');
            if (pendingHostelId) {
              const targetId = pendingHostelId;
              setPendingHostelId(null);
              setSelectedHostelId(targetId);
              showToast(`Welcome, ${user.name}! Room & hostel details unlocked.`);
              return;
            }
            if (user.role === 'owner') navigateTo('owner-dashboard');
            else if (user.role === 'admin') navigateTo('admin-dashboard');
            else navigateTo('student-dashboard');
            showToast(`Welcome, ${user.name}!`);
          }}
          onClose={() => {
            setAuthModalOpen(false);
            setPendingHostelId(null);
            setAuthContextMessage('');
          }}
          showToast={showToast}
          isCloudSync={isCloudSync}
          onOpenLegal={() => setLegalModalOpen(true)}
        />
      )}

      {feedbackModalOpen && (
        <FeedbackModal
          defaultUserType={currentUser?.role === 'owner' ? 'Owner' : 'Student'}
          defaultEmail={currentUser?.email || ''}
          onSubmit={handleFeedbackSubmit}
          onClose={() => setFeedbackModalOpen(false)}
        />
      )}

      {legalModalOpen && (
        <LegalModal
          onClose={() => setLegalModalOpen(false)}
          currentUser={currentUser}
          onGoToDataRights={() =>
            navigateTo(currentUser?.role === 'owner' ? 'owner-dashboard' : 'student-dashboard')
          }
        />
      )}
      </Suspense>

      <Footer
        onNavigate={navigateTo}
        onOpenOwnerAuth={openOwnerSignup}
        onOpenFeedback={() => setFeedbackModalOpen(true)}
        onOpenLegal={() => setLegalModalOpen(true)}
      />
    </div>
  );
}

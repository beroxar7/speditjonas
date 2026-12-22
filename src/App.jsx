import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import {
  Package,
  Truck,
  CheckCircle2,
  MapPin,
  Plus,
  Trash2,
  Users,
  Copy,
  Check,
  ExternalLink,
  ArrowLeft,
  Clock,
  Box,
  X,
} from 'lucide-react';

// Deine Firebase-Konfiguration
const firebaseConfig = {
  apiKey: "AIzaSyC5xkshT3gIOQs7-_VVSyF8JriMHLfU91Y",
  authDomain: "speditjonas.firebaseapp.com",
  projectId: "speditjonas",
  storageBucket: "speditjonas.firebasestorage.app",
  messagingSenderId: "864105929291",
  appId: "1:864105929291:web:2dd313226ba3ab45df0bce",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Hilfsfunktion: wandelt alte Einzel-Aufträge automatisch in eine Liste um
const getOrderItems = (order) => {
  if (Array.isArray(order.items) && order.items.length > 0) {
    return order.items;
  }
  return [
    {
      name: order.item || 'Unbekannter Artikel',
      targetAmount: Number(order.targetAmount) || 1,
      currentAmount: Number(order.currentAmount) || 0,
    },
  ];
};

export default function App() {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'customers'
  const [copiedId, setCopiedId] = useState(null);

  const urlParams = new URLSearchParams(window.location.search);
  const trackingIdFromUrl = urlParams.get('track');
  const [trackingId, setTrackingId] = useState(trackingIdFromUrl);

  // Formular für neue Bestellung (jetzt mit mehreren Items)
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [newOrder, setNewOrder] = useState({
    customerId: '',
    customerName: '',
    world: 'Overworld',
    coords: '',
    eta: 'Donnerstag',
    note: '',
    items: [{ name: '', targetAmount: 64, currentAmount: 0 }],
  });

  // Formular für neuen Kunden
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    name: '',
    world: 'Overworld',
    coords: '',
    note: '',
  });

  useEffect(() => {
    const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setOrders(list);
    });

    const unsubCustomers = onSnapshot(collection(db, 'customers'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setCustomers(list);
    });

    return () => {
      unsubOrders();
      unsubCustomers();
    };
  }, []);

  // Gesamtfortschritt über alle Items eines Auftrags berechnen
  const getProgress = (order) => {
    const items = getOrderItems(order);
    const totalTarget = items.reduce((sum, i) => sum + (Number(i.targetAmount) || 0), 0);
    const totalCurrent = items.reduce((sum, i) => sum + (Number(i.currentAmount) || 0), 0);
    if (totalTarget <= 0) return 0;
    return Math.min(100, Math.round((totalCurrent / totalTarget) * 100));
  };

  const getTotals = (order) => {
    const items = getOrderItems(order);
    return {
      current: items.reduce((sum, i) => sum + (Number(i.currentAmount) || 0), 0),
      target: items.reduce((sum, i) => sum + (Number(i.targetAmount) || 0), 0),
    };
  };

  const getStatusInfo = (order) => {
    const pct = getProgress(order);
    if (order.delivered) return { label: 'Zugestellt', color: 'bg-green-600', step: 4 };
    if (pct === 100) return { label: 'Auf Happy Ghast verladen / Versandbereit', color: 'bg-blue-600', step: 3 };
    if (pct > 0) return { label: 'Wird gefarmt & verpackt', color: 'bg-amber-500', step: 2 };
    return { label: 'Auftrag eingegangen', color: 'bg-slate-500', step: 1 };
  };

  // Item-Zeilen im Formular verwalten
  const addNewItemRow = () => {
    setNewOrder({
      ...newOrder,
      items: [...newOrder.items, { name: '', targetAmount: 1, currentAmount: 0 }],
    });
  };

  const removeNewItemRow = (index) => {
    if (newOrder.items.length === 1) return;
    setNewOrder({
      ...newOrder,
      items: newOrder.items.filter((_, idx) => idx !== index),
    });
  };

  const updateNewItemRow = (index, field, value) => {
    const updated = newOrder.items.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item
    );
    setNewOrder({ ...newOrder, items: updated });
  };

  // Neue Bestellung speichern
  const handleAddOrder = async (e) => {
    e.preventDefault();
    const id = 'SJ-' + Math.floor(1000 + Math.random() * 9000);
    const cleanedItems = newOrder.items
      .filter((i) => i.name.trim() !== '')
      .map((i) => ({
        name: i.name.trim(),
        targetAmount: Number(i.targetAmount) || 1,
        currentAmount: Number(i.currentAmount) || 0,
      }));

    if (cleanedItems.length === 0) return;

    await setDoc(doc(db, 'orders', id), {
      customerId: newOrder.customerId,
      customerName: newOrder.customerName,
      world: newOrder.world,
      coords: newOrder.coords,
      eta: newOrder.eta,
      note: newOrder.note,
      items: cleanedItems,
      delivered: false,
      createdAt: Date.now(),
    });

    setNewOrder({
      customerId: '',
      customerName: '',
      world: 'Overworld',
      coords: '',
      eta: 'Donnerstag',
      note: '',
      items: [{ name: '', targetAmount: 64, currentAmount: 0 }],
    });
    setShowOrderForm(false);
  };

  // Fortschritt eines einzelnen Items ändern
  const updateItemProgress = async (order, itemIndex, delta) => {
    const items = getOrderItems(order).map((item, idx) => {
      if (idx !== itemIndex) return item;
      const next = Math.max(0, Math.min(Number(item.targetAmount), Number(item.currentAmount) + delta));
      return { ...item, currentAmount: next };
    });
    await updateDoc(doc(db, 'orders', order.id), { items });
  };

  // Nachträglich ein Item zu einem bestehenden Auftrag hinzufügen
  const addItemToExistingOrder = async (order) => {
    const name = window.prompt('Welches Item soll hinzugefügt werden? (z. B. Beacon)');
    if (!name || !name.trim()) return;
    const amountStr = window.prompt(`Wie viele "${name.trim()}" wurden bestellt?`, '1');
    const amount = Number(amountStr);
    if (!amount || amount <= 0) return;

    const items = [
      ...getOrderItems(order),
      { name: name.trim(), targetAmount: amount, currentAmount: 0 },
    ];
    await updateDoc(doc(db, 'orders', order.id), { items });
  };

  // Item aus einem bestehenden Auftrag entfernen
  const removeItemFromExistingOrder = async (order, itemIndex) => {
    const currentItems = getOrderItems(order);
    if (currentItems.length <= 1) {
      alert('Ein Auftrag muss mindestens ein Item enthalten.');
      return;
    }
    const items = currentItems.filter((_, idx) => idx !== itemIndex);
    await updateDoc(doc(db, 'orders', order.id), { items });
  };

  const toggleDelivered = async (order) => {
    await updateDoc(doc(db, 'orders', order.id), { delivered: !order.delivered });
  };

  const handleDeleteOrder = async (id) => {
    if (window.confirm('Bestellung wirklich löschen?')) {
      await deleteDoc(doc(db, 'orders', id));
    }
  };

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    const id = 'K-' + Date.now();
    await setDoc(doc(db, 'customers', id), newCustomer);
    setNewCustomer({ name: '', world: 'Overworld', coords: '', note: '' });
    setShowCustomerForm(false);
  };

  const handleDeleteCustomer = async (id) => {
    if (window.confirm('Kunden wirklich löschen?')) {
      await deleteDoc(doc(db, 'customers', id));
    }
  };

  const copyTrackingLink = (id) => {
    const link = `${window.location.origin}${window.location.pathname}?track=${id}`;
    navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // --- KUNDEN-TRACKING-ANSICHT ---
  if (trackingId) {
    const order = orders.find((o) => o.id === trackingId);
    if (!order) {
      return (
        <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
          <Package className="w-14 h-14 text-[#D40511] mb-3" />
          <h1 className="text-2xl font-bold mb-2">Sendung wird gesucht...</h1>
          <p className="text-slate-600 mb-6">
            Sendungsnummer: <strong>{trackingId}</strong>
          </p>
          <button
            onClick={() => {
              setTrackingId(null);
              window.history.pushState({}, '', window.location.pathname);
            }}
            className="text-sm text-[#D40511] underline"
          >
            Zurück zur Übersicht
          </button>
        </div>
      );
    }

    const items = getOrderItems(order);
    const pct = getProgress(order);
    const totals = getTotals(order);
    const status = getStatusInfo(order);

    return (
      <div className="min-h-screen bg-slate-100">
        <header className="bg-[#FFCC00] border-b-4 border-[#D40511] px-6 py-4 shadow-sm">
          <div className="max-w-2xl mx-auto flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[#D40511] italic">
                SPEED IT GmbH
              </h1>
              <p className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                Sendungsverfolgung · Speditjonas
              </p>
            </div>
            <button
              onClick={() => {
                setTrackingId(null);
                window.history.pushState({}, '', window.location.pathname);
              }}
              className="flex items-center gap-1 text-xs font-bold bg-white/80 hover:bg-white px-3 py-1.5 rounded-lg text-slate-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Admin
            </button>
          </div>
        </header>

        <main className="max-w-2xl mx-auto p-6">
          <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white p-6 flex flex-wrap justify-between items-center gap-4">
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Sendungsnummer</p>
                <p className="text-xl font-mono font-bold text-[#FFCC00]">{order.id}</p>
              </div>
              <div className={`px-3 py-1 rounded-full text-xs font-bold ${status.color}`}>
                {status.label}
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Bestellung für {order.customerName}
                </h2>
                <p className="text-xs text-slate-500">{items.length} Position(en)</p>
              </div>

              {/* Gesamt-Fortschrittsbalken */}
              <div>
                <div className="flex justify-between text-sm font-bold mb-2">
                  <span>Gesamtfortschritt: {totals.current} / {totals.target}</span>
                  <span className="text-[#D40511]">{pct}%</span>
                </div>
                <div className="w-full h-4 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#D40511] transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Einzelne Artikel-Liste */}
              <div className="space-y-2.5 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Paketinhalt</p>
                {items.map((item, idx) => {
                  const itemPct = item.targetAmount > 0 ? Math.min(100, Math.round((item.currentAmount / item.targetAmount) * 100)) : 0;
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-bold text-slate-800">{item.targetAmount}x {item.name}</span>
                        <span className="text-xs font-semibold text-slate-500">
                          {item.currentAmount} / {item.targetAmount} ({itemPct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${itemPct === 100 ? 'bg-green-600' : 'bg-amber-500'}`}
                          style={{ width: `${itemPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Lieferdetails */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-5 h-5 text-[#D40511] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-slate-500 font-semibold">Zieladresse ({order.world})</p>
                    <p className="text-sm font-mono font-bold">{order.coords || 'Nicht angegeben'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-5 h-5 text-[#D40511] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-slate-500 font-semibold">Voraussichtliche Lieferung</p>
                    <p className="text-sm font-bold">{order.eta || 'Nach Vereinbarung'}</p>
                  </div>
                </div>
              </div>

              {/* Timeline */}
              <div className="space-y-3 pt-2">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sendungsverlauf</p>
                {[
                  { step: 1, title: 'Auftrag in der Zentrale erfasst', icon: Box },
                  { step: 2, title: 'Rohstoffe werden gefarmt & verpackt', icon: Package },
                  { step: 3, title: 'Happy Ghast beladen / Versandbereit', icon: Truck },
                  { step: 4, title: 'Im Kunden-Briefkasten zugestellt', icon: CheckCircle2 },
                ].map((s) => {
                  const active = status.step >= s.step;
                  const Icon = s.icon;
                  return (
                    <div key={s.step} className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          active ? 'bg-[#FFCC00] text-[#D40511]' : 'bg-slate-200 text-slate-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className={`text-sm font-medium ${active ? 'text-slate-900 font-bold' : 'text-slate-400'}`}>
                        {s.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- ADMIN-DASHBOARD ---
  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-[#FFCC00] border-b-4 border-[#D40511] px-6 py-4 shadow-sm">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#D40511] italic">
              SPEED IT GmbH
            </h1>
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Dispositions-Zentrale · Speditjonas
            </p>
          </div>

          <div className="flex bg-white/80 p-1 rounded-xl gap-1">
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition ${
                activeTab === 'orders' ? 'bg-[#D40511] text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Package className="w-4 h-4" /> Aufträge ({orders.length})
            </button>
            <button
              onClick={() => setActiveTab('customers')}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition ${
                activeTab === 'customers' ? 'bg-[#D40511] text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Users className="w-4 h-4" /> Kunden ({customers.length})
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6">
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-900">Aktuelle Bestellungen</h2>
              <button
                onClick={() => setShowOrderForm(!showOrderForm)}
                className="bg-[#D40511] hover:bg-red-700 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Neuer Auftrag
              </button>
            </div>

            {showOrderForm && (
              <form onSubmit={handleAddOrder} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Aus Kundendatei wählen (optional)</label>
                    <select
                      value={newOrder.customerId}
                      onChange={(e) => {
                        const c = customers.find((x) => x.id === e.target.value);
                        if (c) {
                          setNewOrder({
                            ...newOrder,
                            customerId: c.id,
                            customerName: c.name,
                            world: c.world,
                            coords: c.coords,
                            note: c.note || '',
                          });
                        } else {
                          setNewOrder({ ...newOrder, customerId: '' });
                        }
                      }}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    >
                      <option value="">-- Manuell eingeben --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.world} – {c.coords})
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    required
                    placeholder="Kundenname (z. B. Die Römer)"
                    value={newOrder.customerName}
                    onChange={(e) => setNewOrder({ ...newOrder, customerName: e.target.value })}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Liefertermin (z. B. Donnerstag)"
                    value={newOrder.eta}
                    onChange={(e) => setNewOrder({ ...newOrder, eta: e.target.value })}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                  <select
                    value={newOrder.world}
                    onChange={(e) => setNewOrder({ ...newOrder, world: e.target.value })}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option>Overworld</option>
                    <option>Nether</option>
                    <option>End</option>
                  </select>
                  <input
                    placeholder="Koordinaten (z. B. X: 1420 Y: 72 Z: -310)"
                    value={newOrder.coords}
                    onChange={(e) => setNewOrder({ ...newOrder, coords: e.target.value })}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                {/* Mehrere Artikel im Formular */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Bestellte Artikel</span>
                    <button
                      type="button"
                      onClick={addNewItemRow}
                      className="text-xs font-bold text-[#D40511] hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Weiteres Item hinzufügen
                    </button>
                  </div>

                  {newOrder.items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        required
                        placeholder="Item (z. B. Netherite Ingots oder Beacon)"
                        value={item.name}
                        onChange={(e) => updateNewItemRow(idx, 'name', e.target.value)}
                        className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                      />
                      <input
                        type="number"
                        required
                        min="1"
                        placeholder="Menge"
                        value={item.targetAmount}
                        onChange={(e) => updateNewItemRow(idx, 'targetAmount', e.target.value)}
                        className="w-24 border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                      />
                      {newOrder.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeNewItemRow(idx)}
                          className="p-2 text-slate-400 hover:text-red-600"
                          title="Zeile entfernen"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowOrderForm(false)}
                    className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-bold bg-[#D40511] text-white rounded-lg"
                  >
                    Auftrag anlegen
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-4">
              {orders.length === 0 && (
                <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-dashed border-slate-300">
                  Noch keine Aufträge angelegt. Klicke oben rechts auf „Neuer Auftrag“!
                </div>
              )}

              {orders.map((order) => {
                const items = getOrderItems(order);
                const pct = getProgress(order);
                const totals = getTotals(order);
                const status = getStatusInfo(order);

                return (
                  <div key={order.id} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
                    <div className="flex flex-wrap justify-between items-start gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                            {order.id}
                          </span>
                          <span className={`text-xs font-bold text-white px-2.5 py-0.5 rounded-full ${status.color}`}>
                            {status.label}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mt-1">
                          {order.customerName}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {order.world}: <span className="font-mono">{order.coords}</span> · ETA: {order.eta}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => copyTrackingLink(order.id)}
                          className="text-xs font-bold bg-[#FFCC00] hover:bg-yellow-400 text-slate-900 px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                        >
                          {copiedId === order.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedId === order.id ? 'Link kopiert!' : 'Tracking-Link'}
                        </button>
                        <button
                          onClick={() => {
                            setTrackingId(order.id);
                            window.history.pushState({}, '', `?track=${order.id}`);
                          }}
                          className="text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-lg"
                          title="Kundenansicht öffnen"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteOrder(order.id)}
                          className="text-slate-400 hover:text-red-600 p-1.5"
                          title="Löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Gesamt-Fortschritt */}
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span>Gesamt: {totals.current} / {totals.target}</span>
                        <span className="text-[#D40511]">{pct}%</span>
                      </div>
                      <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#D40511] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Einzelne Artikel mit eigenen Buttons */}
                    <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                      {items.map((item, idx) => {
                        const itemPct = item.targetAmount > 0 ? Math.min(100, Math.round((item.currentAmount / item.targetAmount) * 100)) : 0;
                        return (
                          <div key={idx} className="bg-white p-3 rounded-lg border border-slate-200 space-y-2">
                            <div className="flex justify-between items-center gap-2">
                              <div>
                                <span className="font-bold text-sm text-slate-900">
                                  {item.targetAmount}x {item.name}
                                </span>
                                <span className="ml-2 text-xs font-semibold text-slate-500">
                                  ({item.currentAmount} / {item.targetAmount} · {itemPct}%)
                                </span>
                              </div>
                              {items.length > 1 && (
                                <button
                                  onClick={() => removeItemFromExistingOrder(order, idx)}
                                  className="text-slate-300 hover:text-red-500"
                                  title="Artikel entfernen"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${itemPct === 100 ? 'bg-green-600' : 'bg-amber-500'}`}
                                style={{ width: `${itemPct}%` }}
                              />
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {[-1, +1, +4, +8, +16, +64].map((val) => (
                                <button
                                  key={val}
                                  onClick={() => updateItemProgress(order, idx, val)}
                                  className="text-xs font-bold bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-md"
                                >
                                  {val > 0 ? `+${val}` : val}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}

                      <button
                        onClick={() => addItemToExistingOrder(order)}
                        className="text-xs font-bold text-[#D40511] hover:underline flex items-center gap-1 pt-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Noch ein Item zu diesem Auftrag hinzufügen
                      </button>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        onClick={() => toggleDelivered(order)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
                          order.delivered
                            ? 'bg-green-100 text-green-800'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {order.delivered ? 'Zugestellt' : 'Als zugestellt markieren'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'customers' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-900">Kundendatei</h2>
              <button
                onClick={() => setShowCustomerForm(!showCustomerForm)}
                className="bg-[#D40511] hover:bg-red-700 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gapimport React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import {
  Package,
  Truck,
  CheckCircle2,
  MapPin,
  Plus,
  Trash2,
  Users,
  Copy,
  Check,
  ExternalLink,
  ArrowLeft,
  Clock,
  Box,
} from 'lucide-react';

// Deine Firebase-Konfiguration
const firebaseConfig = {
  apiKey: "AIzaSyC5xkshT3gIOQs7-_VVSyF8JriMHLfU91Y",
  authDomain: "speditjonas.firebaseapp.com",
  projectId: "speditjonas",
  storageBucket: "speditjonas.firebasestorage.app",
  messagingSenderId: "864105929291",
  appId: "1:864105929291:web:2dd313226ba3ab45df0bce",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export default function App() {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'customers'
  const [copiedId, setCopiedId] = useState(null);

  // Prüfen, ob ein Tracking-Link geöffnet wurde (?track=ID)
  const urlParams = new URLSearchParams(window.location.search);
  const trackingIdFromUrl = urlParams.get('track');
  const [trackingId, setTrackingId] = useState(trackingIdFromUrl);

  // Formular-States für neue Bestellung
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [newOrder, setNewOrder] = useState({
    customerId: '',
    customerName: '',
    item: '',
    targetAmount: 64,
    currentAmount: 0,
    world: 'Overworld',
    coords: '',
    eta: 'Donnerstag',
    note: '',
  });

  // Formular-States für neuen Kunden
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    name: '',
    world: 'Overworld',
    coords: '',
    note: '',
  });

  // Live-Daten aus Firestore laden
  useEffect(() => {
    const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setOrders(list);
    });

    const unsubCustomers = onSnapshot(collection(db, 'customers'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setCustomers(list);
    });

    return () => {
      unsubOrders();
      unsubCustomers();
    };
  }, []);

  // Fortschritt berechnen
  const getProgress = (order) => {
    if (!order.targetAmount || order.targetAmount <= 0) return 0;
    return Math.min(100, Math.round((order.currentAmount / order.targetAmount) * 100));
  };

  // Status-Text anhand Fortschritt
  const getStatusInfo = (order) => {
    const pct = getProgress(order);
    if (order.delivered) return { label: 'Zugestellt', color: 'bg-green-600', step: 4 };
    if (pct === 100) return { label: 'Auf Happy Ghast verladen / Versandbereit', color: 'bg-blue-600', step: 3 };
    if (pct > 0) return { label: 'Wird gefarmt & verpackt', color: 'bg-amber-500', step: 2 };
    return { label: 'Auftrag eingegangen', color: 'bg-slate-500', step: 1 };
  };

  // Neue Bestellung speichern
  const handleAddOrder = async (e) => {
    e.preventDefault();
    const id = 'SJ-' + Math.floor(1000 + Math.random() * 9000);
    await setDoc(doc(db, 'orders', id), {
      ...newOrder,
      targetAmount: Number(newOrder.targetAmount),
      currentAmount: Number(newOrder.currentAmount),
      delivered: false,
      createdAt: Date.now(),
    });
    setNewOrder({
      customerId: '',
      customerName: '',
      item: '',
      targetAmount: 64,
      currentAmount: 0,
      world: 'Overworld',
      coords: '',
      eta: 'Donnerstag',
      note: '',
    });
    setShowOrderForm(false);
  };

  // Fortschritt ändern
  const updateProgress = async (order, delta) => {
    const next = Math.max(0, Math.min(order.targetAmount, order.currentAmount + delta));
    await updateDoc(doc(db, 'orders', order.id), { currentAmount: next });
  };

  // Als zugestellt markieren
  const toggleDelivered = async (order) => {
    await updateDoc(doc(db, 'orders', order.id), { delivered: !order.delivered });
  };

  // Bestellung löschen
  const handleDeleteOrder = async (id) => {
    if (window.confirm('Bestellung wirklich löschen?')) {
      await deleteDoc(doc(db, 'orders', id));
    }
  };

  // Neuen Kunden speichern
  const handleAddCustomer = async (e) => {
    e.preventDefault();
    const id = 'K-' + Date.now();
    await setDoc(doc(db, 'customers', id), newCustomer);
    setNewCustomer({ name: '', world: 'Overworld', coords: '', note: '' });
    setShowCustomerForm(false);
  };

  // Kunden löschen
  const handleDeleteCustomer = async (id) => {
    if (window.confirm('Kunden wirklich löschen?')) {
      await deleteDoc(doc(db, 'customers', id));
    }
  };

  // Tracking-Link kopieren
  const copyTrackingLink = (id) => {
    const link = `${window.location.origin}${window.location.pathname}?track=${id}`;
    navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Wenn ein Kunde einen Tracking-Link öffnet -> Kundenansicht rendern
  if (trackingId) {
    const order = orders.find((o) => o.id === trackingId);
    if (!order) {
      return (
        <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
          <Package className="w-14 h-14 text-[#D40511] mb-3" />
          <h1 className="text-2xl font-bold mb-2">Sendung wird gesucht...</h1>
          <p className="text-slate-600 mb-6">Sendungsnummer: <strong>{trackingId}</strong></p>
          <button
            onClick={() => {
              setTrackingId(null);
              window.history.pushState({}, '', window.location.pathname);
            }}
            className="text-sm text-[#D40511] underline"
          >
            Zurück zur Übersicht
          </button>
        </div>
      );
    }

    const pct = getProgress(order);
    const status = getStatusInfo(order);

    return (
      <div className="min-h-screen bg-slate-100">
        {/* Header */}
        <header className="bg-[#FFCC00] border-b-4 border-[#D40511] px-6 py-4 shadow-sm">
          <div className="max-w-2xl mx-auto flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-[#D40511] italic">
                SPEED IT GmbH
              </h1>
              <p className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                Sendungsverfolgung · Speditjonas
              </p>
            </div>
            <button
              onClick={() => {
                setTrackingId(null);
                window.history.pushState({}, '', window.location.pathname);
              }}
              className="flex items-center gap-1 text-xs font-bold bg-white/80 hover:bg-white px-3 py-1.5 rounded-lg text-slate-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Admin
            </button>
          </div>
        </header>

        {/* Tracking Card */}
        <main className="max-w-2xl mx-auto p-6">
          <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white p-6 flex flex-wrap justify-between items-center gap-4">
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Sendungsnummer</p>
                <p className="text-xl font-mono font-bold text-[#FFCC00]">{order.id}</p>
              </div>
              <div className={`px-3 py-1 rounded-full text-xs font-bold ${status.color}`}>
                {status.label}
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {order.targetAmount}x {order.item}
                </h2>
                <p className="text-sm text-slate-500">Empfänger: {order.customerName}</p>
              </div>

              {/* Fortschrittsbalken */}
              <div>
                <div className="flex justify-between text-sm font-bold mb-2">
                  <span>Fortschritt: {order.currentAmount} / {order.targetAmount}</span>
                  <span className="text-[#D40511]">{pct}%</span>
                </div>
                <div className="w-full h-4 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#D40511] transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Lieferdetails */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-5 h-5 text-[#D40511] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-slate-500 font-semibold">Zieladresse ({order.world})</p>
                    <p className="text-sm font-mono font-bold">{order.coords || 'Nicht angegeben'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-5 h-5 text-[#D40511] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-slate-500 font-semibold">Voraussichtliche Lieferung</p>
                    <p className="text-sm font-bold">{order.eta || 'Nach Vereinbarung'}</p>
                  </div>
                </div>
              </div>

              {/* Timeline */}
              <div className="space-y-3 pt-2">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sendungsverlauf</p>
                {[
                  { step: 1, title: 'Auftrag in der Zentrale erfasst', icon: Box },
                  { step: 2, title: 'Rohstoffe werden gefarmt & verpackt', icon: Package },
                  { step: 3, title: 'Happy Ghast beladen / Versandbereit', icon: Truck },
                  { step: 4, title: 'Im Kunden-Briefkasten zugestellt', icon: CheckCircle2 },
                ].map((s) => {
                  const active = status.step >= s.step;
                  const Icon = s.icon;
                  return (
                    <div key={s.step} className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          active ? 'bg-[#FFCC00] text-[#D40511]' : 'bg-slate-200 text-slate-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className={`text-sm font-medium ${active ? 'text-slate-900 font-bold' : 'text-slate-400'}`}>
                        {s.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Admin-Dashboard
  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Header */}
      <header className="bg-[#FFCC00] border-b-4 border-[#D40511] px-6 py-4 shadow-sm">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#D40511] italic">
              SPEED IT GmbH
            </h1>
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Dispositions-Zentrale · Speditjonas
            </p>
          </div>

          <div className="flex bg-white/80 p-1 rounded-xl gap-1">
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition ${
                activeTab === 'orders' ? 'bg-[#D40511] text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Package className="w-4 h-4" /> Aufträge ({orders.length})
            </button>
            <button
              onClick={() => setActiveTab('customers')}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold flex items-center gap-2 transition ${
                activeTab === 'customers' ? 'bg-[#D40511] text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Users className="w-4 h-4" /> Kunden ({customers.length})
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6">
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-900">Aktuelle Bestellungen</h2>
              <button
                onClick={() => setShowOrderForm(!showOrderForm)}
                className="bg-[#D40511] hover:bg-red-700 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Neuer Auftrag
              </button>
            </div>

            {showOrderForm && (
              <form onSubmit={handleAddOrder} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Aus Kundendatei wählen (optional)</label>
                  <select
                    value={newOrder.customerId}
                    onChange={(e) => {
                      const c = customers.find((x) => x.id === e.target.value);
                      if (c) {
                        setNewOrder({
                          ...newOrder,
                          customerId: c.id,
                          customerName: c.name,
                          world: c.world,
                          coords: c.coords,
                          note: c.note || '',
                        });
                      } else {
                        setNewOrder({ ...newOrder, customerId: '' });
                      }
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">-- Manuell eingeben --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.world} – {c.coords})
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  required
                  placeholder="Kundenname (z. B. Die Römer)"
                  value={newOrder.customerName}
                  onChange={(e) => setNewOrder({ ...newOrder, customerName: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Artikel (z. B. Netherite Ingots)"
                  value={newOrder.item}
                  onChange={(e) => setNewOrder({ ...newOrder, item: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="Zielmenge"
                  value={newOrder.targetAmount}
                  onChange={(e) => setNewOrder({ ...newOrder, targetAmount: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  placeholder="Liefertermin (z. B. Donnerstag)"
                  value={newOrder.eta}
                  onChange={(e) => setNewOrder({ ...newOrder, eta: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
                <select
                  value={newOrder.world}
                  onChange={(e) => setNewOrder({ ...newOrder, world: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option>Overworld</option>
                  <option>Nether</option>
                  <option>End</option>
                </select>
                <input
                  placeholder="Koordinaten (z. B. X: 1420 Y: 72 Z: -310)"
                  value={newOrder.coords}
                  onChange={(e) => setNewOrder({ ...newOrder, coords: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
                <div className="md:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowOrderForm(false)}
                    className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-bold bg-[#D40511] text-white rounded-lg"
                  >
                    Auftrag anlegen
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-4">
              {orders.length === 0 && (
                <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-dashed border-slate-300">
                  Noch keine Aufträge angelegt. Klicke oben rechts auf „Neuer Auftrag“!
                </div>
              )}

              {orders.map((order) => {
                const pct = getProgress(order);
                const status = getStatusInfo(order);
                return (
                  <div key={order.id} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                    <div className="flex flex-wrap justify-between items-start gap-3 mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                            {order.id}
                          </span>
                          <span className={`text-xs font-bold text-white px-2.5 py-0.5 rounded-full ${status.color}`}>
                            {status.label}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mt-1">
                          {order.targetAmount}x {order.item}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {order.customerName} · {order.world}: <span className="font-mono">{order.coords}</span> · ETA: {order.eta}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => copyTrackingLink(order.id)}
                          className="text-xs font-bold bg-[#FFCC00] hover:bg-yellow-400 text-slate-900 px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                        >
                          {copiedId === order.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedId === order.id ? 'Link kopiert!' : 'Tracking-Link'}
                        </button>
                        <button
                          onClick={() => {
                            setTrackingId(order.id);
                            window.history.pushState({}, '', `?track=${order.id}`);
                          }}
                          className="text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-lg"
                          title="Kundenansicht öffnen"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteOrder(order.id)}
                          className="text-slate-400 hover:text-red-600 p-1.5"
                          title="Löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mb-3">
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span>{order.currentAmount} / {order.targetAmount} gefarmt</span>
                        <span className="text-[#D40511]">{pct}%</span>
                      </div>
                      <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#D40511] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Quick Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        {[-1, +1, +4, +8, +16, +64].map((val) => (
                          <button
                            key={val}
                            onClick={() => updateProgress(order, val)}
                            className="text-xs font-bold bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-md"
                          >
                            {val > 0 ? `+${val}` : val}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => toggleDelivered(order)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
                          order.delivered
                            ? 'bg-green-100 text-green-800'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {order.delivered ? 'Zugestellt' : 'Als zugestellt markieren'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'customers' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-900">Kundendatei</h2>
              <button
                onClick={() => setShowCustomerForm(!showCustomerForm)}
                className="bg-[#D40511] hover:bg-red-700 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Neuer Kunde
              </button>
            </div>

            {showCustomerForm && (
              <form onSubmit={handleAddCustomer} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  required
                  placeholder="Name / Fraktion (z. B. Die Römer)"
                  value={newCustomer.name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
                <select
                  value={newCustomer.world}
                  onChange={(e) => setNewCustomer({ ...newCustomer, world: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option>Overworld</option>
                  <option>Nether</option>
                  <option>End</option>
                </select>
                <input
                  required
                  placeholder="Briefkasten-Koordinaten (X / Y / Z)"
                  value={newCustomer.coords}
                  onChange={(e) => setNewCustomer({ ...newCustomer, coords: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm md:col-span-2"
                />
                <div className="md:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCustomerForm(false)}
                    className="px-4 py-2 text-sm font-bold text-slate-600"
                  >
                    Abbrechen
                  </button>
                  <button type="submit" className="px-5 py-2 text-sm font-bold bg-[#D40511] text-white rounded-lg">
                    Kunde speichern
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customers.map((c) => (
                <div key={c.id} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-slate-900">{c.name}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {c.world}: <span className="font-mono font-bold text-slate-700">{c.coords}</span>
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteCustomer(c.id)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

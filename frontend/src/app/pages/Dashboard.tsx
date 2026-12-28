import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  DollarSign,
  TrendingDown,
  Flame,
  Apple,
  ChefHat,
  ArrowRight,
  RefreshCw,
  Clock,
  Sparkles,
  Heart,
  Leaf,
  Zap,
  Bell,
  BellOff,
  AlertTriangle,
} from 'lucide-react';
import { apiService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

import { addDays, format } from 'date-fns';
import { optionsFor, price, dayPlan, planId, slots, swaps, groceryList, type Plan } from '../planner';

const FEATURED_RECIPES = [
  { id: 1, name: 'Masala Dosa', category: 'Breakfast', cost: 30, time: 30, calories: 320, image: 'https://images.unsplash.com/photo-1743517894265-c86ab035adef?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=600&q=80' },
  { id: 2, name: 'Dal Tadka', category: 'Main Course', cost: 25, time: 25, calories: 200, image: 'https://images.unsplash.com/photo-1767114915989-c6ab3c8fc42e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=600&q=80' },
  { id: 3, name: 'Idli Sambar', category: 'Breakfast', cost: 25, time: 20, calories: 180, image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=600&q=80' },
  { id: 4, name: 'Paneer Tikka', category: 'Main Course', cost: 60, time: 30, calories: 380, image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=600&q=80' },
  { id: 5, name: 'Chickpea Salad', category: 'Snack', cost: 20, time: 10, calories: 250, image: 'https://images.unsplash.com/photo-1688923130941-889a41f4439c?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=600&q=80' },
  { id: 6, name: 'Butter Chicken', category: 'Non-Veg', cost: 120, time: 45, calories: 480, image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=600&q=80' },
];

export function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [today, setToday] = useState(() => new Date());
  const [index, setIndex] = useState(0);
  const [options, setOptions] = useState<ReturnType<typeof optionsFor>>();
  const [error, setError] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [modes,setModes]=useState<Record<string,string>>({});
  const [feedback,setFeedback]=useState<Record<number,number>>({});
  const [student,setStudent]=useState(false);
  const [saving,setSaving]=useState(false);
  const [actualCost,setActualCost]=useState<number|null>(null);
  const [checked,setChecked]=useState<Record<string,boolean>>({});
  const storageKey = 'nutriwise-week-v1-' + user?.id;

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      if (now.toDateString() !== today.toDateString()) {
        setToday(now);
        setIndex(0);
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [today]);

  useEffect(() => {
    let active = true;
    try {
      setNotificationsEnabled(localStorage.getItem('nutriwise-notifications') !== 'false');
      setSaved(JSON.parse(localStorage.getItem(storageKey) || '{}') || {});
    } catch { setSaved({}); }
    Promise.all([apiService.getUserProfile(),apiService.studio<any[]>('/choices'),apiService.studio<any[]>('/preferences')]).then(([profile, choices, prefs]) => {
      if (!active) return;
      setOptions(optionsFor(profile as Parameters<typeof optionsFor>[0]));
      setSaved(prev=>({...prev,...Object.fromEntries(choices.filter(c=>c.choice).map(c=>[c.day,c.choice]))}));
      setModes(Object.fromEntries(choices.filter(c=>c.mode).map(c=>[c.day,c.mode])));
      setFeedback(Object.fromEntries(prefs.map(p=>[p.mealId,p.liked])));
    }).catch(err => {
      if (active) setError(err.message || 'Could not load your profile.');
    });
    return () => { active = false; };
  }, [storageKey]);

  useEffect(()=>{
    let active=true;
    apiService.studio<any[]>('/events?from='+format(today,'yyyy-MM-dd')+'&to='+format(addDays(today,6),'yyyy-MM-dd')).then(rows=>{
      if(active)setActualCost(rows.filter(e=>e.kind==='expense').reduce((sum,e)=>sum+e.amount,0))
    }).catch(()=>{if(active)setActualCost(null)});
    return ()=>{active=false};
  },[today]);
  const toggleNotifications = () => {
    const newValue = !notificationsEnabled;
    setNotificationsEnabled(newValue);
    localStorage.setItem('nutriwise-notifications', newValue.toString());
  };

  const scheduleNotification = (mealType: string, meal: any) => {
    if (!notificationsEnabled) {
      alert('Please enable notifications first!');
      return;
    }

    const notifications = JSON.parse(localStorage.getItem('nutriwise-meal-notifications') || '{}');
    notifications[mealType] = {
      name: meal.name,
      idealTime: meal.idealTime,
      timing: meal.timing,
      enabled: true,
    };
    localStorage.setItem('nutriwise-meal-notifications', JSON.stringify(notifications));

    alert(`✅ Notification set for ${mealType} at ${meal.idealTime}!`);
  };

  const scheduleAllNotifications = () => {
    if (!notificationsEnabled) {
      alert('Please enable notifications first!');
      return;
    }

    const notifications: any = {};
    Object.entries(mealPlan).forEach(([mealType, meal]: [string, any]) => {
      notifications[mealType] = {
        name: meal.name,
        idealTime: meal.idealTime,
        timing: meal.timing,
        enabled: true,
      };
    });
    localStorage.setItem('nutriwise-meal-notifications', JSON.stringify(notifications));

    alert('✅ Notifications set for all meals!');
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  // Loading state
  if (!options && !error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center">
        <div className="text-center">
          <Sparkles className="w-12 h-12 text-green-500 mx-auto animate-spin mb-4" />
          <p className="text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (!options) {
    const isProfileMissing = error.toLowerCase().includes('profile');
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center px-4">
        <div className={`${isProfileMissing ? 'bg-white border-emerald-200' : 'bg-red-50 border-red-200'} border rounded-lg p-8 max-w-md`}>
          <AlertTriangle className={`w-10 h-10 ${isProfileMissing ? 'text-emerald-700' : 'text-red-500'} mx-auto mb-4`} />
          <h2 className={`text-xl font-bold ${isProfileMissing ? 'text-emerald-950' : 'text-red-800'} mb-2`}>
            {isProfileMissing ? 'Complete Your Profile' : 'Error Loading Dashboard'}
          </h2>
          <p className={`${isProfileMissing ? 'text-emerald-800' : 'text-red-700'} mb-6`}>{error}</p>
          <div className="flex gap-3">
            {isProfileMissing ? (
              <button
                onClick={() => navigate('/profile')}
                className="flex-1 px-4 py-2 bg-emerald-800 text-white rounded-lg hover:bg-emerald-900 font-medium"
              >
                Complete Profile
              </button>
            ) : (
              <>
                <button
                  onClick={() => window.location.reload()}
                  className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium"
                >
                  Retry
                </button>
                <button
                  onClick={() => navigate('/profile')}
                  className="flex-1 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 font-medium"
                >
                  Go to Profile
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const userName = user?.username || 'Student';
  const { best: rawBest, foods, limit: dailyBudget, weekly } = options;
  const best=[...rawBest].sort((a,b)=>rank(b)-rank(a));
  function rank(p:Plan){return Object.values(p).reduce((sum,m)=>sum+(feedback[m.id]||0)*10-(student?parseInt(m.time)||0:0)*.25,0)}
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i);
    const key = format(date, 'yyyy-MM-dd');
    return { date, key, plan: dayPlan(best, date, saved[key]) };
  });
  const { date, key, plan: mealPlan } = week[index];
  const totalCost = price(mealPlan);
  const weekCost = week.reduce((sum, day) => sum + price(day.plan), 0);
  const missing = slots.filter(slot => !mealPlan[slot]);
  const syncChoice = async (body: any) => {
    setSaving(true);
    try { await apiService.studio('/choices/'+key,'PUT',body);
      if(body.choice)setSaved(prev=>({...prev,[key]:body.choice}));
      if(body.mode)setModes(prev=>({...prev,[key]:body.mode}));
      setNotice('Saved to your account.');
    } catch(e:any){setNotice('Not saved: '+e.message)} finally{setSaving(false)}
  };
  const save = (plan: Plan) => syncChoice({choice:planId(plan)});
  const grocery=groceryList(week.map(d=>({plan:d.plan,mode:modes[d.key]})));
  const cookCost=week.filter(d=>modes[d.key]!=='order').reduce((sum,d)=>sum+price(d.plan),0);
  const percent = dailyBudget ? Math.round(totalCost / dailyBudget * 100) : 0;
  const totalCalories = Object.values(mealPlan).reduce((sum: number, meal: any) => sum + (meal.calories || 0), 0);
  const totalProtein = Object.values(mealPlan).reduce((sum: number, meal: any) => sum + (meal.protein || 0), 0);
  const totalCarbs = Object.values(mealPlan).reduce((sum: number, meal: any) => sum + (meal.carbs || 0), 0);
  const totalFat = Object.values(mealPlan).reduce((sum: number, meal: any) => sum + (meal.fats || 0), 0);

  const budgetRemaining = dailyBudget - totalCost;

  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header with Username */}
        <div className="mb-8">
          {userName && (
            <div className="mb-3 text-lg flex flex-wrap gap-2 items-center justify-between">
              <div>
                <span className="text-gray-600">Hello, </span>
                <span className="font-bold text-green-600 text-xl">{userName}</span>
                <span className="text-gray-600"> 👋</span>
              </div>
              <button
                onClick={toggleNotifications}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-all ${
                  notificationsEnabled
                    ? 'bg-green-100 text-green-700 hover:bg-green-200'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title={notificationsEnabled ? 'Disable meal notifications' : 'Enable meal notifications'}
              >
                {notificationsEnabled ? (
                  <>
                    <Bell className="w-5 h-5" />
                    <span className="text-sm font-medium">Notifications On</span>
                  </>
                ) : (
                  <>
                    <BellOff className="w-5 h-5" />
                    <span className="text-sm font-medium">Notifications Off</span>
                  </>
                )}
              </button>
            </div>
          )}
          <h1 className="text-4xl font-normal mb-3" style={{fontFamily:"Georgia, serif"}}>Your week in meals</h1>
          <div className="bg-emerald-950 text-white rounded-2xl p-4 sm:p-6">
            <div className="flex flex-wrap justify-between gap-2 items-center mb-4">
              <div>
                <p className="text-sm text-emerald-100">{format(today, 'd MMM')} – {format(week[6].date, 'd MMM')} · Home-meal cost estimates · delivery excluded</p>
                <p className="text-2xl font-bold">₹{cookCost} <span className="text-base font-normal text-emerald-100">of ₹{weekly}</span></p>
              </div>
              <Link to="/profile" className="underline text-sm">Edit budget &amp; diet</Link>
            </div>
            <div className="week-days grid grid-cols-7 gap-1 sm:gap-3">
              {week.map((day, i) => (
                <button key={day.key} aria-pressed={index === i}
                  onClick={() => { setIndex(i); setNotice(''); }}
                  className={`rounded-xl py-2 text-xs sm:text-sm ${index === i ? 'bg-emerald-100 text-emerald-950' : 'hover:bg-emerald-800 text-white'}`}>
                  {format(day.date, 'EEE')}<strong className="block text-lg">{format(day.date, 'd')}</strong>
                  {modes[day.key]==='order'?'Order':'₹'+price(day.plan)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Link className="pantry-entry" to="/pantry">Cook from my pantry <span>→</span></Link>
        <div className="plan-actions flex flex-wrap items-center gap-3 mb-5">
          <Link to="/wellness" className="rounded-xl bg-emerald-950 text-white px-4 py-3">Open food journal &amp; insights</Link>
          <button aria-pressed={student} onClick={()=>setStudent(v=>!v)} className="border rounded-xl px-4 py-3">{student?'Student mode on':'Student mode off'}</button>
          <label className="flex gap-2 items-center">Meal mode<select disabled={saving} value={modes[key]||'cook'} onChange={e=>syncChoice({mode:e.target.value})} className="border rounded-lg p-2"><option value="cook">Cook at home</option><option value="order">Order in</option></select></label>
        </div>
        {modes[key]==='order'&&<p className="bg-amber-50 p-3 rounded-xl mb-4">This day is excluded from groceries. Delivery prices and availability are not known; search your preferred delivery app and log the actual expense.</p>}
        {/* Stats Cards */}
        <div className="plan-stats grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl p-6 text-white shadow-lg">
            <DollarSign className="w-8 h-8 mb-3 opacity-90" />
            <div className="text-3xl font-bold mb-1">₹{totalCost}</div>
            <div className="text-green-100">Planned cost</div>
            <div className="mt-2 text-sm">Budget: ₹{dailyBudget}</div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
            <TrendingDown className="w-8 h-8 mb-3 text-green-600" />
            <div className="text-3xl font-bold mb-1">₹{budgetRemaining}</div>
            <div className="text-gray-600">Remaining</div>
            <div className="mt-2 text-sm text-green-600">Daily balance</div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
            <Flame className="w-8 h-8 mb-3 text-orange-600" />
            <div className="text-3xl font-bold mb-1">—</div>
            <div className="text-gray-600">Calories</div>
            <div className="mt-2 text-sm text-gray-500">Source not verified</div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
            <Apple className="w-8 h-8 mb-3 text-red-600" />
            <div className="text-3xl font-bold mb-1">—</div>
            <div className="text-gray-600">Protein</div>
            <div className="mt-2 text-sm text-gray-500">Source not verified</div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">{index === 0 ? 'Today' : format(date, 'EEEE')} · {format(date, 'd MMM')}</h2>
              <div className="flex gap-2">
                {index === 0 && totalCost > 0 && <button onClick={scheduleAllNotifications} className="px-3 py-2 bg-blue-50 text-blue-800 rounded-lg">Notify all</button>}
                {best.length > 1 && <button
                  disabled={saving} onClick={() => save(best[(best.indexOf(mealPlan) + 1) % best.length])}
                  className="flex items-center gap-2 px-3 py-2 bg-emerald-700 text-white rounded-lg">
                  <RefreshCw size={16} /> New plan
                </button>}
              </div>
            </div>
            {missing.length > 0 && <p className="rounded-xl bg-amber-50 text-amber-900 p-4">
              No fit for {missing.join(', ')} within ₹{dailyBudget} and your filters. Totals cover listed meals only.
            </p>}
            <p className="text-sm text-gray-600">Meal ideas, not a full-day dietary prescription. Missing meals or small portions do not mean you should skip food. Check ingredients, portions and food safety independently; the legacy catalogue cannot verify allergies, nutrition or medical suitability.</p>
            <details className="text-sm text-gray-700">
              <summary className="cursor-pointer text-emerald-800 font-semibold">How meals are chosen</summary>
              <p className="mt-2">Each day gets one seventh of your budget, rounded down. We filter the 16 legacy meal ideas, maximise coverage, and rank by affordability and your likes/dislikes. Student mode prefers shorter preparation. Swaps preserve the other meals. Choices synchronize through your account.</p>
            </details>
            <div role="status" className="text-sm text-emerald-800">{notice}</div>
            {/* Meal Cards */}
            <div className="space-y-4">
              {Object.entries(mealPlan).map(([mealType, meal]) => (
                <div
                  key={mealType}
                  className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100 hover:shadow-xl transition-all"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="text-xs uppercase tracking-wide text-green-600 font-semibold mb-1">
                        {mealType}
                      </div>
                      <h3 className="text-xl font-bold mb-2">{meal.name}</h3>
                      <div className="flex flex-wrap items-center gap-1 text-sm text-gray-600">
                        <Clock className="w-4 h-4 text-blue-500" />
                        <span className="font-medium text-blue-600">{meal.idealTime}</span>
                        <span className="text-gray-400">•</span>
                        <span>{meal.timing}</span>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end space-y-2">
                      <div>
                        <div className="text-2xl font-bold text-green-600">₹{meal.cost}</div>
                        <div className="text-sm text-gray-500">Cook: {meal.time}</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {meal.items.map((item, i) => (
                      <span
                        key={i}
                        className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                      >
                        {item}
                      </span>
                    ))}
                  </div>

                  <div className="flex gap-2 mb-3">{[1,-1].map(v=><button key={v} aria-pressed={feedback[meal.id]===v} disabled={saving} className="border rounded-lg px-3 py-2 text-sm" onClick={async()=>{setSaving(true);try{const liked=feedback[meal.id]===v?0:v;await apiService.studio('/preferences/'+meal.id,'PUT',{liked});setFeedback(p=>({...p,[meal.id]:liked}));setNotice('Preference saved.')}catch(e:any){setNotice(e.message)}finally{setSaving(false)}}}>{v===1?'Like':'Dislike'}</button>)}</div>
                  {(() => {
                    const choices = swaps(mealPlan, mealType, foods, dailyBudget);
                    return choices.length ? (
                      <select aria-label={'Swap ' + mealType} value=""
                        disabled={saving} className="w-full rounded-lg border border-emerald-200 bg-emerald-50 p-3 mb-4 text-sm text-emerald-900"
                        onChange={event => {
                          const choice = choices.find(food => food.id === Number(event.target.value));
                          if (choice) save({ ...mealPlan, [mealType]: choice });
                        }}>
                        <option value="" disabled>Swap {mealType} · {choices.length} available</option>
                        {choices.map(food => <option key={food.id} value={food.id}>
                          {food.name} · ₹{food.cost} estimated
                        </option>)}
                      </select>
                    ) : <p className="text-sm text-gray-600 mb-4">No other {mealType} fits this plan.</p>;
                  })()}
                  <div className="flex flex-wrap gap-3 items-center justify-between pt-4 border-t border-gray-100">
                    <div className="flex items-center space-x-4 text-sm">
                      <div className="flex items-center space-x-1">
                        <Flame className="w-4 h-4 text-orange-500" />
                        <span>Nutrition unverified</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Apple className="w-4 h-4 text-red-500" />
                        <span></span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      {index === 0 && <button
                        onClick={() => scheduleNotification(mealType, meal)}
                        className="flex items-center space-x-1 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-all text-sm font-medium"
                        title="Set notification for this meal"
                      >
                        <Bell className="w-4 h-4" />
                        <span>Notify</span>
                      </button>}
                      <Link
                        to="/recipes"
                        className="flex items-center space-x-1 text-green-600 hover:text-green-700 font-medium"
                      >
                        <ChefHat className="w-4 h-4" />
                        <span>Recipe</span>
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-6 border border-green-100">
              <h3 className="font-bold mb-4">Quick Actions</h3>
              <div className="grid md:grid-cols-2 gap-3">
                <Link
                  to="/recipes"
                  className="flex items-center justify-between p-4 bg-white rounded-lg hover:shadow-md transition-all"
                >
                  <div className="flex items-center space-x-3">
                    <ChefHat className="w-5 h-5 text-green-600" />
                    <span className="font-medium">Find Recipes</span>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-400" />
                </Link>
                <Link
                  to="/comparison"
                  className="flex items-center justify-between p-4 bg-white rounded-lg hover:shadow-md transition-all"
                >
                  <div className="flex items-center space-x-3">
                    <DollarSign className="w-5 h-5 text-green-600" />
                    <span className="font-medium">Compare Costs</span>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-400" />
                </Link>
              </div>
            </div>
          </div>

          {/* Analytics Sidebar */}
          <div className="space-y-5">

            <section className="bg-white rounded-2xl p-5 border border-gray-100">
              <h3 className="font-bold text-gray-800 mb-2">Grocery checklist</h3>
              <p className="text-sm text-gray-600 mb-3">Cook-at-home days only. Known quantities are combined only when units match. Unspecified amounts require checking the actual recipe.</p>
              {grocery.map(({name,unit,quantity,uses})=>{const id=name+'|'+unit;return <label key={id} className="flex gap-2 items-start border-b border-gray-100 py-2 text-sm"><input type="checkbox" checked={!!checked[id]} onChange={e=>setChecked(p=>({...p,[id]:e.target.checked}))}/><span>{name} · {unit?quantity+' '+unit:uses+' uses (quantity unknown)'}</span></label>})}
              <p className="mt-3 font-medium">Home meal estimate ₹{cookCost}</p><p className="text-sm mt-2">Actual food spending recorded: {actualCost===null?'Unavailable':'₹'+actualCost.toFixed(2)}</p>
            </section>
            {/* Budget Ring */}
            <div className="bg-white rounded-2xl p-5 shadow-lg border border-gray-100">
              <h3 className="font-bold text-gray-800 mb-4">Budget Usage</h3>
              <div className="flex items-center gap-5">
                <div className="relative flex-shrink-0">
                  <svg width="90" height="90" viewBox="0 0 90 90">
                    <circle cx="45" cy="45" r="36" fill="none" stroke="#e5e7eb" strokeWidth="10" />
                    <circle cx="45" cy="45" r="36" fill="none" stroke="#34d399" strokeWidth="10"
                      strokeDasharray={`${percent * 2.26} 226`}
                      strokeLinecap="round"
                      transform="rotate(-90 45 45)" />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-bold text-gray-800">
                      {percent}%
                    </span>
                  </div>
                </div>
                <div className="flex-1 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-gray-500">Planned</span><span className="font-bold text-gray-800">₹{totalCost}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Budget</span><span className="font-bold text-gray-800">₹{dailyBudget}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Remaining</span><span className="font-bold text-green-600">₹{Math.max(0, budgetRemaining)}</span></div>
                </div>
              </div>
            </div>

            {/* Meal Status */}
            <div className="bg-white rounded-2xl p-5 shadow-lg border border-gray-100">
              <h3 className="font-bold text-gray-800 mb-3">Meal coverage</h3>
              <div className="grid grid-cols-2 gap-3">
                {['breakfast', 'lunch', 'snack', 'dinner'].map(type => {
                  const has = !!mealPlan[type];
                  return (
                    <div key={type} className={`flex items-center gap-2 p-2.5 rounded-xl text-sm font-medium ${
                      has ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-400'
                    }`}>
                      <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${has ? 'bg-green-500' : 'bg-gray-300'}`} />
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tip Card */}
            <div className="bg-gradient-to-br from-blue-500 to-cyan-600 rounded-2xl p-5 text-white shadow-lg">
              <h3 className="font-bold mb-2">💡 Today's Tip</h3>
              <p className="text-sm text-blue-100 mb-3">
                Prep your meals in advance on Sundays — it saves time and keeps you on budget all week!
              </p>
              <Link to="/tips" className="inline-flex items-center text-sm font-medium hover:underline">
                More nutrition tips <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            </div>

          </div>
        </div>

        {/* ── Featured Recipes ── */}
        <div className="mt-10">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-2xl font-bold">Featured Recipes</h2>
              <p className="text-gray-500 text-sm mt-0.5">Explore our hand-picked South Indian & popular recipes</p>
            </div>
            <Link to="/recipes" className="flex items-center gap-1.5 text-green-600 font-semibold text-sm hover:underline">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {FEATURED_RECIPES.map((recipe) => (
              <Link
                key={recipe.id}
                to="/recipes"
                className="group bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-lg hover:-translate-y-1 transition-all duration-200"
              >
                <div className="relative h-32 overflow-hidden">
                  <img
                    src={recipe.image}
                    alt={recipe.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = ''; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-2 right-2 text-white text-xs font-bold leading-tight line-clamp-2">{recipe.name}</span>
                </div>
                <div className="px-3 py-2">
                  <span className="inline-block text-xs bg-green-100 text-green-700 rounded-full px-2 py-0.5 font-medium mb-1">{recipe.category}</span>
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <span className="flex items-center gap-0.5"><Clock className="w-3 h-3" /> {recipe.time}m</span>
                    <span className="flex items-center gap-0.5"><Flame className="w-3 h-3" /> {recipe.calories}</span>
                    <span className="flex items-center gap-0.5"><DollarSign className="w-3 h-3" /> ₹{recipe.cost}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}

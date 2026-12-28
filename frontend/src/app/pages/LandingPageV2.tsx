import { useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChefHat,
  Plus,
  Refrigerator,
  ShoppingBasket,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { recipes } from '../recipes';
import { key } from '../pantry';
import '../design.css';

const options = ['Egg Bhurji', 'Vegetable Khichdi', 'Banana Smoothie'].map((name) =>
  recipes.find((r) => r.name === name)!,
);
const features = [
  {
    to: '/pantry',
    Icon: Refrigerator,
    title: 'My pantry',
    copy: 'Track quantities, see what’s due soon and turn missing ingredients into a shopping list.',
  },
  {
    to: '/recipes',
    Icon: BookOpen,
    title: 'Recipe finder',
    copy: 'Search by ingredient and budget, then follow the cooking steps from your phone.',
  },
  {
    to: '/dashboard',
    Icon: CalendarDays,
    title: 'Weekly planner',
    copy: 'Set a weekly budget, swap individual meals and plan which days to cook.',
  },
];
export function LandingPageV2() {
  const { isAuthenticated } = useAuth();
  const [dish, setDish] = useState(options[0]);
  const [owned, setOwned] = useState(options[0].ingredients.slice(0, 4));
  const missing = dish.ingredients.filter((i) => !owned.some((item) => key(item) === key(i)));
  const start = isAuthenticated ? '/pantry' : '/signup?next=pantry';
  return (
    <div className="home-nw">
      <header>
        <div className="wrap">
          <Link className="wordmark" to="/">
            <ChefHat size={32} />
            NutriWise
          </Link>
          <nav aria-label="Explore">
            <a href="#demo">Try Pantry</a>
            <a href="#tools">Features</a>
          </nav>
          <div className="home-links">
            <Link to={isAuthenticated ? '/dashboard' : '/login'}>
              {isAuthenticated ? 'Planner' : 'Log in'}
            </Link>
            <Link className="nw-action" to={start}>
              {isAuthenticated ? 'Pantry' : 'Sign up'}
            </Link>
          </div>
        </div>
      </header>
      <main>
        <section className="hero wrap">
          <div className="pitch">
            <span className="eyebrow">PANTRY &amp; MEAL PLANNER</span>
            <h1>
              Good meals start <em>in your pantry.</em>
            </h1>
            <p>
              Find Indian recipes with ingredients you already have. Plan your week in rupees and buy only
              what’s missing.
            </p>
            <div className="hero-actions">
              <Link className="nw-action" to={start}>
                {isAuthenticated ? 'Open my pantry' : 'Build my pantry'} <ArrowRight size={19} />
              </Link>
              <a href="#demo">Try an example</a>
            </div>
          </div>
          <div className="hero-photo">
            <img
              src="/meal.webp"
              alt="Indian curries with rice, served family style"
              width="960"
              height="1080"
            />
            <div className="hero-note">
              <span>
                <ShoppingBasket size={22} />
              </span>
              <div>
                <small>Sample shopping list</small>
                <strong>Ginger, cumin &amp; ghee</strong>
              </div>
            </div>
          </div>
        </section>
        <section id="demo" className="wrap">
          <div className="example">
            <div>
              <span className="eyebrow">PANTRY PREVIEW</span>
              <h2>What can you cook?</h2>
              <p>Pick a dish and tap the ingredients you have. The shopping list updates as you go.</p>
              <div className="demo-tabs">
                {options.map((r) => (
                  <button
                    key={r.name}
                    aria-pressed={dish === r}
                    onClick={() => {
                      setDish(r);
                      setOwned(r.ingredients.slice(0, 4));
                    }}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="demo-recipe">
              <h3>{dish.name}</h3>
              <p>
                {dish.time} min · ₹{dish.cost} estimated
              </p>
              <div className="quick-items">
                {dish.ingredients.map((i) => (
                  <button
                    key={i}
                    aria-pressed={owned.includes(i)}
                    onClick={() => setOwned(owned.includes(i) ? owned.filter((n) => n !== i) : [...owned, i])}
                  >
                    {owned.includes(i) ? <Check size={16} /> : <Plus size={16} />}
                    {i}
                  </button>
                ))}
              </div>
              <div role="status">
                <strong>{missing.length ? 'To buy' : 'All listed ingredients selected'}</strong>
                <p>{missing.join(', ')}</p>
              </div>
            </div>
          </div>
        </section>
        <section id="tools" className="wrap">
          <h2>From your kitchen to your week</h2>
          <div className="tools-grid">
            {features.map(({ Icon, to, title, copy }) => (
              <Link to={to} key={to}>
                <Icon size={26} />
                <h3>
                  {title}
                  <ArrowRight size={19} />
                </h3>
                <p>{copy}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <footer className="wrap">
        <span className="wordmark">
          <ChefHat size={24} />
          NutriWise
        </span>
        <Link to="/admin/login">Admin login</Link>
      </footer>
    </div>
  );
}

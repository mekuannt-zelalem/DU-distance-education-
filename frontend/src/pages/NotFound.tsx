import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return <div className="state-page">
    <span className="state-code"><Compass size={26} /></span>
    <h1>Page not found</h1>
    <p>The page you are looking for doesn&apos;t exist or may have moved.</p>
    <Link className="primary-btn" to="/"><ArrowLeft size={16} /> Back to home</Link>
  </div>;
}

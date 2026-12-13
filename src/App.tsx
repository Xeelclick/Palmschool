import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Signup from './pages/Signup';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import VerifyEmail from './pages/VerifyEmail';
import PendingApproval from './pages/PendingApproval';
import CompleteProfile from './pages/CompleteProfile';
import SetPassword from './pages/SetPassword';
import JoinStaff from './pages/JoinStaff';
import ParentJoin from './pages/ParentJoin';
import ParentDashboard from './pages/parent/ParentDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import FeatureShowcase from './pages/admin/FeatureShowcase';
import AssistantDashboard from './pages/admin/AssistantDashboard';
import AdminOfficerDashboard from './pages/adminofficer/AdminOfficerDashboard';
import ExamOfficerDashboard from './pages/examofficer/ExamOfficerDashboard';
import FormMasterDashboard from './pages/formmaster/FormMasterDashboard';
import DirectorDashboard from './pages/director/DirectorDashboard';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import PartnerDashboard from './pages/partner/PartnerDashboard';
import WhatsAppButton from './components/WhatsAppButton';
import WelcomeSplash from './components/WelcomeSplash';

export default function App() {
  return (
    <>
    <WelcomeSplash />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/pending-approval" element={<PendingApproval />} />
      <Route path="/complete-profile" element={<CompleteProfile />} />
      <Route path="/set-password" element={<SetPassword />} />
      <Route path="/join" element={<JoinStaff />} />
      <Route path="/parent/join" element={<ParentJoin />} />

      <Route path="/admin" element={<ProtectedRoute roles={['SUPER_ADMIN']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/features" element={<ProtectedRoute roles={['SUPER_ADMIN']}><FeatureShowcase /></ProtectedRoute>} />
      <Route path="/assistant" element={<ProtectedRoute roles={['ASSISTANT', 'SUPER_ADMIN']}><AssistantDashboard /></ProtectedRoute>} />
      <Route path="/director" element={<ProtectedRoute roles={['DIRECTOR']}><DirectorDashboard /></ProtectedRoute>} />
      <Route path="/teacher" element={<ProtectedRoute roles={['TEACHER']}><TeacherDashboard /></ProtectedRoute>} />
      <Route path="/admin-officer" element={<ProtectedRoute roles={['ADMIN_OFFICER']}><AdminOfficerDashboard /></ProtectedRoute>} />
      <Route path="/exam-officer" element={<ProtectedRoute roles={['EXAM_OFFICER']}><ExamOfficerDashboard /></ProtectedRoute>} />
      <Route path="/form-master" element={<ProtectedRoute roles={['FORM_MASTER']}><FormMasterDashboard /></ProtectedRoute>} />
      <Route path="/partner" element={<ProtectedRoute roles={['PARTNER']}><PartnerDashboard /></ProtectedRoute>} />
      <Route path="/parent" element={<ProtectedRoute roles={['PARENT']}><ParentDashboard /></ProtectedRoute>} />
    </Routes>
    <WhatsAppButton />
    </>
  );
}

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { MainArea } from '@/components/MainArea';
import AppLayout from '@/layouts/AppLayout';
import ChannelsLayout from '@/layouts/ChannelsLayout';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ChannelRoute from '@/pages/ChannelRoute';
import InvitePage from '@/pages/InvitePage';
import SelectServerPlaceholder from '@/pages/SelectServerPlaceholder';
import SelectChannelPlaceholder from '@/pages/SelectChannelPlaceholder';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ErrorBoundary>
          <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/invite/:code" element={<InvitePage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/channels" replace />} />
            <Route path="channels" element={<MainArea />}>
              <Route index element={<SelectServerPlaceholder />} />
              <Route path=":serverId" element={<ChannelsLayout />}>
                <Route index element={<SelectChannelPlaceholder />} />
                <Route path=":channelId" element={<ChannelRoute />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;

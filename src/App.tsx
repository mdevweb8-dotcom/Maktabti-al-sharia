import React from 'react';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { AiAssistantScreen } from './screens/AiAssistantScreen';
import { AiProvidersScreen } from './screens/AiProvidersScreen';
import { AllBooksScreen } from './screens/AllBooksScreen';
import { ApiSecurityScreen } from './screens/ApiSecurityScreen';
import { ApiUsageScreen } from './screens/ApiUsageScreen';
import { BookDetailScreen } from './screens/BookDetailScreen';
import { CategoriesAdminScreen } from './screens/CategoriesAdminScreen';
import { ContinueReadingScreen } from './screens/ContinueReadingScreen';
import { DownloadManagerScreen } from './screens/DownloadManagerScreen';
import { FavoritesScreen } from './screens/FavoritesScreen';
import { HomeScreen } from './screens/HomeScreen';
import { IndexingScreen } from './screens/IndexingScreen';
import { InternalBrowserScreen } from './screens/InternalBrowserScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { OnlineSearchScreen } from './screens/OnlineSearchScreen';
import { OperationLogsScreen } from './screens/OperationLogsScreen';
import { PermissionsScreen } from './screens/PermissionsScreen';
import { ReaderScreen } from './screens/ReaderScreen';
import { ScheduledTasksScreen } from './screens/ScheduledTasksScreen';
import { ScienceDetailScreen } from './screens/ScienceDetailScreen';
import { SciencesScreen } from './screens/SciencesScreen';
import { SearchScreen } from './screens/SearchScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SourcesScreen } from './screens/SourcesScreen';
import { SplashScreen } from './screens/SplashScreen';
import { TaskLogsScreen } from './screens/TaskLogsScreen';
import { UnclassifiedScreen } from './screens/UnclassifiedScreen';

const ScreenRouter: React.FC = () => {
  const { currentNav } = useLibrary();

  switch (currentNav.screen) {
    case 'splash':
      return <SplashScreen />;
    case 'onboarding':
      return <OnboardingScreen />;
    case 'permissions':
      return <PermissionsScreen />;
    case 'indexing':
      return <IndexingScreen />;
    case 'home':
      return <HomeScreen />;
    case 'all-books':
      return <AllBooksScreen />;
    case 'sciences':
      return <SciencesScreen />;
    case 'science-detail':
      return (
        <ScienceDetailScreen scienceId={currentNav.scienceId ?? 'general-islamic'} />
      );
    case 'book-detail':
      return <BookDetailScreen bookId={currentNav.bookId ?? ''} />;
    case 'reader':
      return <ReaderScreen bookId={currentNav.bookId ?? ''} />;
    case 'search':
      return <SearchScreen />;
    case 'online-search':
      return <OnlineSearchScreen />;
    case 'ai-assistant':
      return <AiAssistantScreen />;
    case 'internal-browser':
      return <InternalBrowserScreen />;
    case 'downloads':
      return <DownloadManagerScreen />;
    case 'scheduled-tasks':
      return <ScheduledTasksScreen />;
    case 'task-logs':
      return <TaskLogsScreen />;
    case 'ai-providers':
      return <AiProvidersScreen />;
    case 'api-security':
      return <ApiSecurityScreen />;
    case 'api-usage':
      return <ApiUsageScreen />;
    case 'favorites':
      return <FavoritesScreen />;
    case 'continue-reading':
      return <ContinueReadingScreen />;
    case 'unclassified':
      return <UnclassifiedScreen />;
    case 'categories-admin':
      return <CategoriesAdminScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'sources':
      return <SourcesScreen />;
    case 'operation-logs':
      return <OperationLogsScreen />;
    default:
      return <HomeScreen />;
  }
};

export default function App() {
  return (
    <LibraryProvider>
      <ScreenRouter />
    </LibraryProvider>
  );
}

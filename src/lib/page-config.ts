export const pageConfig: Record<
  string,
  {
    title: string;
    description: string;
  }
> = {
  "/": {
    title: "Dashboard Overview",
    description:
      "Welcome back! Here's what's happening on the marketplace today.",
  },
  "/applications": {
    title: "Assessment Submissions",
    description: "Review candidates' skills assessments and AI scores",
  },
  "/assessments": {
    title: "Assessments",
    description: "Build and publish the skills assessments used for vetting",
  },
  "/requests": {
    title: "Interview Requests",
    description: "Schedule interviews for requests bookkeepers have accepted",
  },
  "/meetings": {
    title: "Interviews",
    description: "Track interviews and turn completed ones into contracts",
  },
  "/engagements": {
    title: "Contracts & Projects",
    description: "Contracts awaiting signature, active projects and history",
  },
  "/courses": {
    title: "Courses",
    description: "Build courses, lessons, quizzes and assignments",
  },
  "/tracks": {
    title: "Specialization Tracks",
    description: "Bundle courses and an optional capstone into a credential",
  },
  "/mentoring": {
    title: "Mentoring",
    description: "Publish mentoring slots and manage booked sessions",
  },
  "/enrollments": {
    title: "Enrollments",
    description: "Who is enrolled in which course",
  },
  "/course-assignments": {
    title: "Assignment Reviews",
    description: "Grade submitted course assignments and give feedback",
  },
  "/certificates": {
    title: "Certificates",
    description: "Issue, review and revoke course completion certificates",
  },
  "/settings": {
    title: "Platform Settings",
    description: "Fees and thresholds the platform applies",
  },
  "/disputes": {
    title: "Disputes",
    description: "Resolve complaints about projects, with optional fee refunds",
  },
  "/analytics": {
    title: "Analytics & Reports",
    description:
      "Funnel, revenue, training and assessment results, exportable as CSV",
  },
  "/blog": {
    title: "Blog & Resources",
    description: "Articles and downloadable resources for the website",
  },
  "/newsletter": {
    title: "Newsletter",
    description: "Confirmed subscribers and exports",
  },
  "/cms": {
    title: "Website Content",
    description: "Edit the text and images on the public website pages",
  },
  "/support": {
    title: "Support Inbox",
    description: "Answer questions from bookkeepers and business owners",
  },
  "/payments": {
    title: "Payments",
    description: "Subscription payments and their status",
  },
  "/payments/active": {
    title: "Active Subscribers",
    description: "Everyone whose subscription is currently active",
  },
  "/payments/fees": {
    title: "Fee Ledger",
    description: "Platform fees collected, refunded and outstanding",
  },
  "/plans": {
    title: "Subscription Plans",
    description: "Plans offered on the public website",
  },
  "/inquiries": {
    title: "Contact Inquiries",
    description: "Messages sent through the website contact form",
  },
  "/bookkeepers": {
    title: "Bookkeepers",
    description: "Vet bookkeeper applications before they join the marketplace",
  },
  "/business-owners": {
    title: "Business Owners",
    description: "Approve business owners before they can request bookkeepers",
  },
  "/users-management": {
    title: "Users Management",
    description: "Manage user accounts and permissions",
  },
};

export const getPageConfig = (pathname: string) => {
  if (pathname.startsWith("/applications/")) {
    return {
      title: "Review Submission",
      description: "Read the answers, check the AI evaluation and decide",
    };
  }
  if (pathname.startsWith("/courses/")) {
    return {
      title: "Edit Course",
      description: "Modules, lessons, uploads, quizzes and assignments",
    };
  }
  if (pathname === "/blog/new") {
    return {
      title: "New Post",
      description: "Write an article or add a resource",
    };
  }
  if (pathname.startsWith("/blog/")) {
    return {
      title: "Edit Post",
      description: "Update content, SEO and publication",
    };
  }
  if (pathname === "/engagements/new") {
    return {
      title: "New Contract",
      description: "Create the contract after a completed interview",
    };
  }
  if (pathname.startsWith("/engagements/")) {
    return {
      title: "Project",
      description: "Contract, payment and milestone overview",
    };
  }
  if (pathname === "/assessments/new") {
    return {
      title: "New Assessment",
      description: "Create a skills assessment",
    };
  }
  if (pathname.startsWith("/assessments/")) {
    return {
      title: "Edit Assessment",
      description: "Update questions, sections and unlock rules",
    };
  }
  return (
    pageConfig[pathname] || {
      title: "Dashboard",
      description: "Welcome back",
    }
  );
};

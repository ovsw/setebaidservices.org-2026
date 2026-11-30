import {
  type Block,
  hasEditorBackground,
  isEditorBackground,
  resolveSectionBands,
  resolveSectionBoundaries,
} from "@/components/blocks/section-boundaries";
import { type LivePerspective } from "next-sanity/live";
import { createDataAttribute } from "next-sanity";
import LatestArticles from "@/components/blocks/latest-articles";
import FaqAccordion from "@/components/blocks/faq-accordion";
import StoryFeature from "@/components/blocks/story-feature";
import TeamMembers from "@/components/blocks/team-members";
import RichTextBlock from "@/components/blocks/rich-text-block";
import CtaBanner from "@/components/blocks/cta-banner";
import BenefitCards from "@/components/blocks/benefit-cards";
import HomeHero from "@/components/blocks/home-hero";
import ImageCollageFeature from "@/components/blocks/image-collage-feature";
import FeatureCards from "@/components/blocks/feature-cards";
import StackedFeatureRows from "@/components/blocks/stacked-feature-rows";
import InnerHero from "@/components/blocks/inner-hero";
import StackedTimeline from "@/components/blocks/stacked-timeline";
import PackingChecklist from "@/components/blocks/packing-checklist";
import BigImageList from "@/components/blocks/big-image-list";
import DirectorCta from "@/components/blocks/director-cta";
import LargeSlides from "@/components/blocks/large-slides";
import HeadingImage from "@/components/blocks/heading-image";
import QuoteWall from "@/components/blocks/quote-wall";
import TiltedFeatureCards from "@/components/blocks/tilted-feature-cards";
import RingPhotoBenefits from "@/components/blocks/ring-photo-benefits";
import DateCards from "@/components/blocks/date-cards";
import QuoteTrack from "@/components/blocks/quote-track";
import BentoCollage from "@/components/blocks/bento-collage";
import NudgeBanner from "@/components/blocks/nudge-banner";
import PhotoBanner from "@/components/blocks/photo-banner";
import FaqHub from "@/components/blocks/faq-hub";
import WordSwap from "@/components/blocks/word-swap";
import FlipCards from "@/components/blocks/flip-cards";
import PhotoStrip from "@/components/blocks/photo-strip";
import PricingTiers from "@/components/blocks/pricing-tiers";
import AskAboutCampForm from "@/components/blocks/ask-about-camp-form";
import MemorialCardForm from "@/components/blocks/memorial-card-form";
import ImpactNumbers from "@/components/blocks/impact-numbers";
import ImpactSpotlight from "@/components/blocks/impact-spotlight";
import ParentsGuideForm from "@/components/blocks/parents-guide-form";
// page-builder-generator:component-imports
import { dataset, projectId } from "@/sanity/lib/env";
import type { BlogListing } from "@/lib/blog-index";
import type { PageButtonContext } from "@/components/blocks/section-parts";
import type { ClinicNote } from "@/components/clinic-welcome";
import type { NewsletterPdf } from "@/components/newsletter-pdf";

type BlockEditingProps = {
  dataAttribute?: (path: string) => string | undefined;
  memberDataAttribute?: (
    documentId: string,
    path: string,
  ) => string | undefined;
  testimonialDataAttribute?: (
    documentId: string,
    path: string,
  ) => string | undefined;
};

/** Page context every section receives; see PageButtonContext. */
type BlockPageContextProps = PageButtonContext;

/** Page data a route hands to one section type. */
type BlockPageDataProps = {
  blogListing?: BlogListing;
  clinicNote?: ClinicNote;
  newsletterPdf?: NewsletterPdf;
};

const serverFieldEditingBlockTypes = new Set<Block["_type"]>([
  "latestArticles",
  "faqAccordion",
  "storyFeature",
  "teamMembers",
  "richTextBlock",
  "ctaBanner",
  "benefitCards",
  "homeHero",
  "imageCollageFeature",
  "featureCards",
  "stackedFeatureRows",
  "innerHero",
  "stackedTimeline",
  "packingChecklist",
  "bigImageList",
  "directorCta",
  "largeSlides",
  "headingImage",
  "quoteWall",
  "faqHub",
  "wordSwap",
  "flipCards",
  "photoStrip",
  "pricingTiers",
  "askAboutCampForm",
  "memorialCardForm",
  "impactNumbers",
  "impactSpotlight",
  "parentsGuideForm",
  "tiltedFeatureCards",
  "ringPhotoBenefits",
  "dateCards",
  "bentoCollage",
  "nudgeBanner",
  "photoBanner",
  // page-builder-generator:editing-types
]);

const componentMap: Partial<{
  [K in Block["_type"]]: React.ComponentType<
    Extract<Block, { _type: K }> & BlockEditingProps
  >;
}> = {
  latestArticles: LatestArticles,
  faqAccordion: FaqAccordion,
  storyFeature: StoryFeature,
  teamMembers: TeamMembers,
  richTextBlock: RichTextBlock,
  ctaBanner: CtaBanner,
  benefitCards: BenefitCards,
  homeHero: HomeHero,
  imageCollageFeature: ImageCollageFeature,
  featureCards: FeatureCards,
  stackedFeatureRows: StackedFeatureRows,
  innerHero: InnerHero,
  stackedTimeline: StackedTimeline,
  packingChecklist: PackingChecklist,
  bigImageList: BigImageList,
  directorCta: DirectorCta,
  largeSlides: LargeSlides,
  headingImage: HeadingImage,
  quoteWall: QuoteWall,
  faqHub: FaqHub,
  wordSwap: WordSwap,
  flipCards: FlipCards,
  photoStrip: PhotoStrip,
  pricingTiers: PricingTiers,
  askAboutCampForm: AskAboutCampForm,
  memorialCardForm: MemorialCardForm,
  impactNumbers: ImpactNumbers,
  impactSpotlight: ImpactSpotlight,
  parentsGuideForm: ParentsGuideForm,
  tiltedFeatureCards: TiltedFeatureCards,
  ringPhotoBenefits: RingPhotoBenefits,
  dateCards: DateCards,
  quoteTrack: QuoteTrack,
  bentoCollage: BentoCollage,
  nudgeBanner: NudgeBanner,
  photoBanner: PhotoBanner,
  // page-builder-generator:component-map
};

export default function Blocks({
  blocks,
  blogListing,
  clinicNote,
  documentId,
  documentType = "page",
  giving = false,
  newsletterPdf,
  stega,
}: {
  blocks: Block[];
  /** The Blog page's post list, rendered by its Latest Posts section. */
  blogListing?: BlogListing;
  /** A clinic's own page: its name and message, shown in the opening hero. */
  clinicNote?: ClinicNote;
  documentId: string;
  documentType?: "blogIndex" | "blogPostSettings" | "homePage" | "newsletter" | "page";
  /** A giving page, under /donate. */
  giving?: boolean;
  /** A newsletter issue's PDF, offered in its opening Inner Hero. */
  newsletterPdf?: NewsletterPdf;
  perspective: LivePerspective;
  stega: boolean;
}) {
  // A stored block whose type has no renderer (a removed section type) is
  // skipped. Drop it before resolving boundaries so its neighbours meet
  // as if it were not there and the trait table is never read for it.
  const sections = (blocks ?? []).filter((block) => block._type in componentMap);
  const boundaries = resolveSectionBoundaries(sections);
  const bands = resolveSectionBands(boundaries);
  const pageContext: BlockPageContextProps = {
    giving,
    homePage: documentType === "homePage",
  };

  const wrappers = sections.map((block, index) => {
        const Component = componentMap[block._type] as React.ComponentType<
          Block & BlockEditingProps & BlockPageContextProps & BlockPageDataProps
        >;

        const blockPath = `blocks[_key=="${block._key}"]`;
        const dataSanity = stega
          ? createDataAttribute({
              baseUrl: process.env.NEXT_PUBLIC_STUDIO_URL || "http://localhost:3333",
              dataset,
              id: documentId,
              path: blockPath,
              projectId,
              type: documentType,
            }).toString()
          : undefined;
        const dataAttribute = stega
          ? (path: string) =>
              createDataAttribute({
                baseUrl: process.env.NEXT_PUBLIC_STUDIO_URL || "http://localhost:3333",
                dataset,
                id: documentId,
                path: `${blockPath}.${path}`,
                projectId,
                type: documentType,
              }).toString()
          : undefined;
        const boundary = boundaries[index];
        // Fixed-background sections (heroes, night sections) render their own
        // colour and the query does not project `background` for them; every
        // other section receives the resolved editor background.
        const themedBlock: Block =
          hasEditorBackground(block) && isEditorBackground(boundary.background)
            ? { ...block, background: boundary.background }
            : block;
        const editingProps: BlockEditingProps =
          block._type === "teamMembers"
              ? {
                  dataAttribute,
                  memberDataAttribute: stega
                    ? (memberId: string, path: string) =>
                        createDataAttribute({
                          baseUrl:
                            process.env.NEXT_PUBLIC_STUDIO_URL ||
                            "http://localhost:3333",
                          dataset,
                          id: memberId,
                          path,
                          projectId,
                          type: "teamMember",
                        }).toString()
                    : undefined,
                }
                : block._type === "quoteWall" || block._type === "quoteTrack"
                  ? {
                      dataAttribute,
                      testimonialDataAttribute: stega
                        ? (testimonialId: string, path: string) =>
                            createDataAttribute({
                              baseUrl:
                                process.env.NEXT_PUBLIC_STUDIO_URL ||
                                "http://localhost:3333",
                              dataset,
                              id: testimonialId,
                              path,
                              projectId,
                              type: "testimonial",
                            }).toString()
                        : undefined,
                    }
                : serverFieldEditingBlockTypes.has(block._type)
              ? { dataAttribute }
              : {};
        const pageDataProps: BlockPageDataProps =
          block._type === "latestArticles" && blogListing
            ? { blogListing }
            : block._type === "homeHero" && index === 0 && clinicNote
              ? { clinicNote }
              : block._type === "innerHero" && index === 0 && newsletterPdf
                ? { newsletterPdf }
                : {};

        return (
          // Presentation's overlay sets `cursor: move` on a section it can
          // drag, sometimes before hydration; that one attribute may differ.
          <div
            data-sanity={dataSanity}
            data-seam-top={boundary.seamTop ? "" : undefined}
            data-seam-bottom={boundary.seamBottom ? "" : undefined}
            data-mirror={boundary.mirror ? "" : undefined}
            data-tuck={boundary.tuck ? "" : undefined}
            data-tuck-below={boundary.tuckBelow ? "" : undefined}
            data-smile-above={boundary.smileAbove ? "" : undefined}
            data-smile-below={boundary.smileBelow ? "" : undefined}
            suppressHydrationWarning
            key={block._key}
          >
            <Component
              {...themedBlock}
              {...editingProps}
              {...pageContext}
              {...pageDataProps}
            />
          </div>
        );
      });

  // A band is a run of sections joined by seams: one continuous surface.
  // The stylesheet paints the surface texture on the band, so the texture
  // does not restart at every seam. A band whose bottom meets a different
  // colour hangs a smile curve of its own colour into the next band.
  return (
    <>
      {bands.map((band) => (
        <div
          data-band={band.background}
          data-band-tuck={band.tuck ? "" : undefined}
          data-band-smile={band.smile ? "" : undefined}
          key={sections[band.start]._key}
          style={{ zIndex: band.layer }}
        >
          {wrappers.slice(band.start, band.end)}
          {band.smile ? <div aria-hidden="true" data-smile="" /> : null}
        </div>
      ))}
    </>
  );
}

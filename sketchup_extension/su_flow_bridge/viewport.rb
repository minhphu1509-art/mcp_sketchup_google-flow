# frozen_string_literal: true

require 'fileutils'

module SuFlowBridge
  module Viewport
    RENDER_MODES = {
      'standard' => nil,
      'hidden_line' => 1,
      'clay' => 5
    }.freeze

    module_function

    def capture(params)
      model = Sketchup.active_model
      raise 'No active SketchUp model open' unless model

      width = (params['width'] || 1920).to_i.clamp(320, 4096)
      height = (params['height'] || 1080).to_i.clamp(240, 4096)
      mode = (params['mode'] || 'standard').to_s
      raise ArgumentError, "Invalid viewport mode: #{mode}" unless RENDER_MODES.key?(mode)

      antialias = params.key?('antialias') ? !!params['antialias'] : true
      output_path = params['output_path'].to_s.strip
      raise ArgumentError, 'output_path is required' if output_path.empty?

      FileUtils.mkdir_p(File.dirname(output_path))

      scene_name = params['scene_name']
      pages = model.pages
      original_page = pages.selected_page
      original_transition = model.options['PageOptions']['ShowTransition']
      rendering_options = model.rendering_options
      original_render_mode = rendering_options['RenderMode']
      target_scene_name = original_page ? original_page.name : nil

      begin
        if scene_name && !scene_name.to_s.strip.empty?
          target_page = pages[scene_name.to_s]
          raise ArgumentError, "Scene not found: #{scene_name}" unless target_page

          model.options['PageOptions']['ShowTransition'] = false
          pages.selected_page = target_page
          target_scene_name = target_page.name
        end

        override_mode = RENDER_MODES[mode]
        rendering_options['RenderMode'] = override_mode unless override_mode.nil?

        view = model.active_view
        view.refresh

        ok = view.write_image(
          filename: output_path,
          width: width,
          height: height,
          antialias: antialias,
          transparent: false
        )
        raise "SketchUp write_image failed for #{output_path}" unless ok

        {
          filePath: output_path,
          width: width,
          height: height,
          mode: mode,
          sceneName: target_scene_name
        }
      ensure
        rendering_options['RenderMode'] = original_render_mode
        if scene_name && original_page && pages.selected_page != original_page
          model.options['PageOptions']['ShowTransition'] = false
          pages.selected_page = original_page
        end
        model.options['PageOptions']['ShowTransition'] = original_transition
        model.active_view.refresh
      end
    end
  end
end
